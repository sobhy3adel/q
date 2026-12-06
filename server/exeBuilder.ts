import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

export interface ExeBuildInput {
  bundleId: string;
  username: string;
  fullName: string;
  durationDays: number;
  encryptedHtml: string;
  isTrial?: boolean;
  disableBackup?: boolean;
}

export interface ExeBuildResult {
  mode: 'exe' | 'kit';
  filename: string;
  mimeType: string;
  buffer: Buffer;
}

export function findWindowsCscPath(): string | null {
  if (process.platform !== 'win32') return null;
  const winDir = process.env.WINDIR || 'C:\\Windows';
  const candidates = [
    path.join(winDir, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
    path.join(winDir, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function escapeCSharpString(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
}

function computeDeterministicPort(bundleId: string): number {
  const hash = crypto.createHash('sha256').update(`PPT-EXE-PORT|${bundleId}`).digest();
  const num = hash.readUInt16BE(0);
  return 42000 + (num % 14000);
}

function buildLauncherCSharpSource(opts: {
  bundleId: string;
  username: string;
  fullName: string;
  preferredPort: number;
  xorKeyBase64: string;
  isTrial?: boolean;
  disableBackup?: boolean;
}): string {
  const safeBundleId = escapeCSharpString(opts.bundleId);
  const safeUsername = escapeCSharpString(opts.username);
  const safeFullName = escapeCSharpString(opts.fullName);
  const safeXorKey = escapeCSharpString(opts.xorKeyBase64);
  const disableBackupFlag = opts.disableBackup ? 'true' : 'false';
  const isTrialFlag = opts.isTrial ? 'true' : 'false';

  return (
    '\uFEFF' +
    String.raw`using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace PPTClassArenaLauncher
{
    internal static class Program
    {
        private const string BUNDLE_ID = "${safeBundleId}";
        private const string TEACHER_USERNAME = "${safeUsername}";
        private const string TEACHER_FULLNAME = "${safeFullName}";
        private const string XOR_KEY_B64 = "${safeXorKey}";
        private const int PREFERRED_PORT = ${opts.preferredPort};
        private const bool IS_TRIAL = ${isTrialFlag};
        private const bool DISABLE_BACKUP = ${disableBackupFlag};
        private const string RESOURCE_NAME = "ClassArenaPayload.bin";

        private static string _baseDir;
        private static byte[] _htmlBytes;
        private static string _hwidHash;
        private static int _activePort;
        private static TcpListener _listener;
        private static volatile bool _running = true;
        private static DateTime _lastHeartbeatUtc = DateTime.UtcNow;
        private static volatile bool _closingRequested = false;
        private static DateTime _closingRequestedUtc = DateTime.MinValue;
        private static readonly object _fileLock = new object();
        private static Process _browserProc = null;

        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            _baseDir = AppDomain.CurrentDomain.BaseDirectory;
            _hwidHash = ComputeWindowsHwidHash();
            _htmlBytes = LoadAndPrepareHtmlBytes();

            if (_htmlBytes == null || _htmlBytes.Length == 0)
            {
                MessageBox.Show(
                    "تعذر تحميل ملفات البرنامج المشفرة.",
                    "PPT Class Arena",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            if (!StartLoopbackServer())
            {
                MessageBox.Show(
                    "تعذر تشغيل الخادم المحلي للبرنامج على هذا الجهاز.",
                    "PPT Class Arena",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            string appUrl = string.Format("http://127.0.0.1:{0}/", _activePort);
            LaunchDesktopWindow(appUrl);

            TrayAppContext ctx = new TrayAppContext(appUrl);
            Application.Run(ctx);
        }

        private static string ComputeWindowsHwidHash()
        {
            StringBuilder sb = new StringBuilder();
            try
            {
                using (RegistryKey localKey = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64))
                using (RegistryKey sub = localKey.OpenSubKey(@"SOFTWARE\Microsoft\Cryptography"))
                {
                    if (sub != null)
                    {
                        object val = sub.GetValue("MachineGuid");
                        if (val != null) sb.Append(val.ToString());
                    }
                }
            }
            catch { }

            if (sb.Length == 0)
            {
                try
                {
                    using (RegistryKey localKey32 = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry32))
                    using (RegistryKey sub32 = localKey32.OpenSubKey(@"SOFTWARE\Microsoft\Cryptography"))
                    {
                        if (sub32 != null)
                        {
                            object val32 = sub32.GetValue("MachineGuid");
                            if (val32 != null) sb.Append(val32.ToString());
                        }
                    }
                }
                catch { }
            }

            sb.Append("|");
            sb.Append(Environment.MachineName ?? "");
            sb.Append("|");
            sb.Append(Environment.ProcessorCount.ToString());

            using (SHA256 sha = SHA256.Create())
            {
                byte[] digest = sha.ComputeHash(Encoding.UTF8.GetBytes("PPT-EXE-HWID|" + sb.ToString()));
                StringBuilder hex = new StringBuilder(digest.Length * 2);
                for (int i = 0; i < digest.Length; i++)
                {
                    hex.Append(digest[i].ToString("x2"));
                }
                return hex.ToString();
            }
        }

        private static byte[] LoadAndPrepareHtmlBytes()
        {
            try
            {
                Assembly asm = Assembly.GetExecutingAssembly();
                byte[] masked = null;
                using (Stream resStream = asm.GetManifestResourceStream(RESOURCE_NAME))
                {
                    if (resStream == null) return null;
                    using (MemoryStream ms = new MemoryStream())
                    {
                        resStream.CopyTo(ms);
                        masked = ms.ToArray();
                    }
                }

                byte[] key = Convert.FromBase64String(XOR_KEY_B64);
                byte[] gz = new byte[masked.Length];
                for (int i = 0; i < masked.Length; i++)
                {
                    gz[i] = (byte)(masked[i] ^ key[i % key.Length]);
                }

                string htmlText;
                using (MemoryStream gzMs = new MemoryStream(gz))
                using (GZipStream gzip = new GZipStream(gzMs, CompressionMode.Decompress))
                using (StreamReader sr = new StreamReader(gzip, Encoding.UTF8))
                {
                    htmlText = sr.ReadToEnd();
                }

                string bootScript = "<script>window.__PPT_EXE_MODE__=true;window.__PPT_EXE_HWID__=\"" + _hwidHash + "\";</script>";
                int headIdx = htmlText.IndexOf("<head>", StringComparison.OrdinalIgnoreCase);
                if (headIdx >= 0)
                {
                    htmlText = htmlText.Insert(headIdx + 6, "\n  " + bootScript);
                }
                else
                {
                    htmlText = bootScript + htmlText;
                }

                return Encoding.UTF8.GetBytes(htmlText);
            }
            catch
            {
                return null;
            }
        }

        private static bool StartLoopbackServer()
        {
            for (int offset = 0; offset < 40; offset++)
            {
                int candidate = PREFERRED_PORT + offset;
                try
                {
                    TcpListener tl = new TcpListener(IPAddress.Loopback, candidate);
                    tl.Start();
                    _listener = tl;
                    _activePort = candidate;
                    Thread acceptThread = new Thread(AcceptLoop);
                    acceptThread.IsBackground = true;
                    acceptThread.Start();
                    return true;
                }
                catch { }
            }

            try
            {
                TcpListener fallback = new TcpListener(IPAddress.Loopback, 0);
                fallback.Start();
                _listener = fallback;
                _activePort = ((IPEndPoint)fallback.LocalEndpoint).Port;
                Thread acceptThread = new Thread(AcceptLoop);
                acceptThread.IsBackground = true;
                acceptThread.Start();
                return true;
            }
            catch
            {
                return false;
            }
        }

        private static void AcceptLoop()
        {
            while (_running && _listener != null)
            {
                try
                {
                    TcpClient client = _listener.AcceptTcpClient();
                    ThreadPool.QueueUserWorkItem(HandleClient, client);
                }
                catch
                {
                    if (!_running) break;
                    Thread.Sleep(50);
                }
            }
        }

        private static void HandleClient(object state)
        {
            TcpClient client = state as TcpClient;
            if (client == null) return;
            try
            {
                client.ReceiveTimeout = 10000;
                client.SendTimeout = 15000;
                using (NetworkStream stream = client.GetStream())
                {
                    byte[] headerBuf = new byte[65536];
                    int totalRead = 0;
                    int headerEnd = -1;

                    while (totalRead < headerBuf.Length)
                    {
                        int n = stream.Read(headerBuf, totalRead, headerBuf.Length - totalRead);
                        if (n <= 0) break;
                        totalRead += n;
                        headerEnd = FindHeaderEnd(headerBuf, totalRead);
                        if (headerEnd >= 0) break;
                    }

                    if (headerEnd < 0) return;

                    string headerText = Encoding.ASCII.GetString(headerBuf, 0, headerEnd);
                    string[] lines = headerText.Split(new[] { "\r\n" }, StringSplitOptions.None);
                    if (lines.Length == 0) return;

                    string[] reqParts = lines[0].Split(' ');
                    if (reqParts.Length < 2) return;

                    string method = reqParts[0].ToUpperInvariant();
                    string rawTarget = reqParts[1];
                    int contentLength = 0;

                    for (int i = 1; i < lines.Length; i++)
                    {
                        int colon = lines[i].IndexOf(':');
                        if (colon > 0)
                        {
                            string hk = lines[i].Substring(0, colon).Trim();
                            string hv = lines[i].Substring(colon + 1).Trim();
                            if (string.Equals(hk, "Content-Length", StringComparison.OrdinalIgnoreCase))
                            {
                                int parsedLen;
                                if (int.TryParse(hv, out parsedLen) && parsedLen > 0)
                                {
                                    contentLength = Math.Min(parsedLen, 16 * 1024 * 1024);
                                }
                            }
                        }
                    }

                    byte[] bodyBytes = new byte[0];
                    if (contentLength > 0)
                    {
                        bodyBytes = new byte[contentLength];
                        int bodyStart = headerEnd + 4;
                        int alreadyHave = Math.Max(0, totalRead - bodyStart);
                        int copyNow = Math.Min(alreadyHave, contentLength);
                        if (copyNow > 0)
                        {
                            Buffer.BlockCopy(headerBuf, bodyStart, bodyBytes, 0, copyNow);
                        }
                        int offset = copyNow;
                        while (offset < contentLength)
                        {
                            int n = stream.Read(bodyBytes, offset, contentLength - offset);
                            if (n <= 0) break;
                            offset += n;
                        }
                    }

                    string pathOnly = rawTarget;
                    string queryStr = "";
                    int qIdx = rawTarget.IndexOf('?');
                    if (qIdx >= 0)
                    {
                        pathOnly = rawTarget.Substring(0, qIdx);
                        queryStr = rawTarget.Substring(qIdx + 1);
                    }

                    if (pathOnly == "/" || pathOnly == "/index.html")
                    {
                        _lastHeartbeatUtc = DateTime.UtcNow;
                        _closingRequested = false;
                        WriteResponse(stream, 200, "OK", "text/html; charset=utf-8", _htmlBytes);
                        return;
                    }

                    if (pathOnly == "/__exe_heartbeat")
                    {
                        _lastHeartbeatUtc = DateTime.UtcNow;
                        _closingRequested = false;
                        WriteResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes("{\"ok\":true}"));
                        return;
                    }

                    if (pathOnly == "/__exe_closing")
                    {
                        _closingRequested = true;
                        _closingRequestedUtc = DateTime.UtcNow;
                        WriteResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes("{\"ok\":true}"));
                        return;
                    }

                    if (pathOnly == "/__offline_backup")
                    {
                        if (DISABLE_BACKUP)
                        {
                            WriteResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes("{\"ok\":false,\"trialBlocked\":true}"));
                            return;
                        }
                        string requestedName = ExtractQueryParam(queryStr, "filename");
                        if (method == "GET")
                        {
                            string respJson = HandleBackupGet(requestedName);
                            WriteResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(respJson));
                            return;
                        }
                        if (method == "POST")
                        {
                            string bodyText = Encoding.UTF8.GetString(bodyBytes);
                            string respJson = HandleBackupPost(requestedName, bodyText);
                            WriteResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(respJson));
                            return;
                        }
                    }

                    WriteResponse(stream, 404, "Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Not found"));
                }
            }
            catch { }
            finally
            {
                try { client.Close(); } catch { }
            }
        }

        private static int FindHeaderEnd(byte[] buf, int len)
        {
            for (int i = 0; i <= len - 4; i++)
            {
                if (buf[i] == 13 && buf[i + 1] == 10 && buf[i + 2] == 13 && buf[i + 3] == 10)
                {
                    return i;
                }
            }
            return -1;
        }

        private static void WriteResponse(NetworkStream stream, int code, string statusText, string contentType, byte[] body)
        {
            byte[] payload = body ?? new byte[0];
            string headers = string.Format(
                "HTTP/1.1 {0} {1}\r\nContent-Type: {2}\r\nContent-Length: {3}\r\nCache-Control: no-store, no-cache, must-revalidate\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n",
                code,
                statusText,
                contentType,
                payload.Length
            );
            byte[] headBytes = Encoding.ASCII.GetBytes(headers);
            stream.Write(headBytes, 0, headBytes.Length);
            if (payload.Length > 0)
            {
                stream.Write(payload, 0, payload.Length);
            }
            stream.Flush();
        }

        private static string ExtractQueryParam(string queryStr, string key)
        {
            if (string.IsNullOrEmpty(queryStr)) return "";
            string[] pairs = queryStr.Split('&');
            for (int i = 0; i < pairs.Length; i++)
            {
                int eq = pairs[i].IndexOf('=');
                string k = eq >= 0 ? Uri.UnescapeDataString(pairs[i].Substring(0, eq).Replace('+', ' ')) : pairs[i];
                if (string.Equals(k, key, StringComparison.OrdinalIgnoreCase))
                {
                    return eq >= 0 ? Uri.UnescapeDataString(pairs[i].Substring(eq + 1).Replace('+', ' ')) : "";
                }
            }
            return "";
        }

        private static string SafeBackupFilename(string raw)
        {
            string s = (raw ?? "").Trim();
            if (s.EndsWith(".json", StringComparison.OrdinalIgnoreCase))
            {
                s = s.Substring(0, s.Length - 5);
            }
            char[] invalid = Path.GetInvalidFileNameChars();
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < s.Length; i++)
            {
                char ch = s[i];
                bool isInvalid = false;
                for (int j = 0; j < invalid.Length; j++)
                {
                    if (ch == invalid[j]) { isInvalid = true; break; }
                }
                sb.Append(isInvalid ? '_' : ch);
            }
            string cleaned = sb.ToString().Trim().Trim('_');
            if (string.IsNullOrEmpty(cleaned))
            {
                return "ClassArena_Backup.json";
            }
            return cleaned + ".json";
        }

        private static string JsonEscape(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", "").Replace("\n", "");
        }

        private static bool LooksLikeValidSnapshotJson(string text)
        {
            if (string.IsNullOrEmpty(text)) return false;
            string trimmed = text.Trim();
            return trimmed.StartsWith("{") && trimmed.EndsWith("}") && trimmed.Contains("\"classes\"");
        }

        private static string HandleBackupGet(string requestedName)
        {
            lock (_fileLock)
            {
                string file = SafeBackupFilename(requestedName);
                string target = Path.Combine(_baseDir, file);
                string snapshotRaw = "null";
                string resolvedFile = file;

                if (!File.Exists(target) && string.Equals(file, "ClassArena_Backup.json", StringComparison.OrdinalIgnoreCase))
                {
                    try
                    {
                        string[] jsonFiles = Directory.GetFiles(_baseDir, "*.json");
                        DateTime newest = DateTime.MinValue;
                        for (int i = 0; i < jsonFiles.Length; i++)
                        {
                            string candidate = jsonFiles[i];
                            string content = File.ReadAllText(candidate, Encoding.UTF8);
                            if (LooksLikeValidSnapshotJson(content))
                            {
                                DateTime wt = File.GetLastWriteTimeUtc(candidate);
                                if (wt > newest)
                                {
                                    newest = wt;
                                    target = candidate;
                                    resolvedFile = Path.GetFileName(candidate);
                                }
                            }
                        }
                    }
                    catch { }
                }

                if (File.Exists(target))
                {
                    try
                    {
                        string content = File.ReadAllText(target, Encoding.UTF8);
                        if (LooksLikeValidSnapshotJson(content))
                        {
                            snapshotRaw = content.Trim();
                        }
                    }
                    catch { }
                }

                return "{\"ok\":true,\"bridge\":\"ppt-local-folder\",\"mode\":\"same-folder\",\"file\":\"" +
                    JsonEscape(resolvedFile) +
                    "\",\"snapshot\":" +
                    snapshotRaw +
                    "}";
            }
        }

        private static string HandleBackupPost(string requestedName, string bodyText)
        {
            lock (_fileLock)
            {
                if (string.IsNullOrEmpty(bodyText) || !LooksLikeValidSnapshotJson(bodyText))
                {
                    return "{\"ok\":false}";
                }

                bool hasClasses = !bodyText.Contains("\"classes\": []") && !bodyText.Contains("\"classes\":[]");
                bool hasDeleted = !bodyText.Contains("\"deletedClasses\": []") && !bodyText.Contains("\"deletedClasses\":[]");
                if (!hasClasses && !hasDeleted)
                {
                    return "{\"ok\":true,\"skippedEmpty\":true}";
                }

                string chosenName = requestedName;
                int bnIdx = bodyText.IndexOf("\"backupName\"", StringComparison.Ordinal);
                if (bnIdx >= 0)
                {
                    int colonIdx = bodyText.IndexOf(':', bnIdx + 12);
                    if (colonIdx >= 0)
                    {
                        int q1 = bodyText.IndexOf('"', colonIdx + 1);
                        if (q1 >= 0)
                        {
                            int q2 = bodyText.IndexOf('"', q1 + 1);
                            if (q2 > q1 + 1)
                            {
                                string parsedBn = bodyText.Substring(q1 + 1, q2 - q1 - 1);
                                if (!string.IsNullOrEmpty(parsedBn.Trim()))
                                {
                                    chosenName = parsedBn;
                                }
                            }
                        }
                    }
                }

                string file = SafeBackupFilename(chosenName);
                string target = Path.Combine(_baseDir, file);
                string tmp = target + ".tmp";
                File.WriteAllText(tmp, bodyText, new UTF8Encoding(false));
                if (File.Exists(target))
                {
                    try
                    {
                        File.Replace(tmp, target, null, true);
                    }
                    catch
                    {
                        File.Copy(tmp, target, true);
                        try { File.Delete(tmp); } catch { }
                    }
                }
                else
                {
                    File.Move(tmp, target);
                }

                return "{\"ok\":true,\"mode\":\"same-folder\",\"file\":\"" + JsonEscape(file) + "\"}";
            }
        }

        private static string FindAppBrowserPath()
        {
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string lad = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

            string[] candidates = new string[]
            {
                Path.Combine(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(pf, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(lad, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(pf, "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(pf86, "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(lad, "Google", "Chrome", "Application", "chrome.exe"),
            };

            for (int i = 0; i < candidates.Length; i++)
            {
                if (!string.IsNullOrEmpty(candidates[i]) && File.Exists(candidates[i]))
                {
                    return candidates[i];
                }
            }
            return null;
        }

        private static void LaunchDesktopWindow(string appUrl)
        {
            try
            {
                string browser = FindAppBrowserPath();
                if (!string.IsNullOrEmpty(browser))
                {
                    string lad = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                    string profileDir = Path.Combine(lad, "PPT_ClassArena", "profile_" + BUNDLE_ID);
                    Directory.CreateDirectory(profileDir);

                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = browser;
                    psi.Arguments = string.Format(
                        "--app=\"{0}\" --user-data-dir=\"{1}\" --no-first-run --no-default-browser-check --disable-features=msEdgeDevTools",
                        appUrl,
                        profileDir
                    );
                    psi.UseShellExecute = false;
                    _browserProc = Process.Start(psi);
                    return;
                }
            }
            catch { }

            try
            {
                Process.Start(appUrl);
            }
            catch { }
        }

        private static void ShutdownAndExit()
        {
            _running = false;
            try
            {
                if (_listener != null) _listener.Stop();
            }
            catch { }
            Application.Exit();
        }

        private sealed class TrayAppContext : ApplicationContext
        {
            private readonly NotifyIcon _trayIcon;
            private readonly System.Windows.Forms.Timer _watchTimer;
            private readonly string _appUrl;

            public TrayAppContext(string appUrl)
            {
                _appUrl = appUrl;
                ContextMenuStrip menu = new ContextMenuStrip();

                ToolStripMenuItem openItem = new ToolStripMenuItem("فتح البرنامج / Open Class Arena");
                openItem.Click += delegate { LaunchDesktopWindow(_appUrl); };
                menu.Items.Add(openItem);

                ToolStripMenuItem folderItem = new ToolStripMenuItem("فتح مجلد النسخة الاحتياطية / Open Backup Folder");
                folderItem.Click += delegate
                {
                    try { Process.Start("explorer.exe", _baseDir); } catch { }
                };
                menu.Items.Add(folderItem);

                menu.Items.Add(new ToolStripSeparator());

                ToolStripMenuItem exitItem = new ToolStripMenuItem("إغلاق البرنامج / Exit");
                exitItem.Click += delegate { ExitCleanly(); };
                menu.Items.Add(exitItem);

                _trayIcon = new NotifyIcon();
                _trayIcon.Icon = SystemIcons.Shield;
                _trayIcon.Text = ("PPT Class Arena - " + TEACHER_FULLNAME).Length > 63
                    ? ("PPT Class Arena - " + TEACHER_FULLNAME).Substring(0, 63)
                    : ("PPT Class Arena - " + TEACHER_FULLNAME);
                _trayIcon.ContextMenuStrip = menu;
                _trayIcon.DoubleClick += delegate { LaunchDesktopWindow(_appUrl); };
                _trayIcon.Visible = true;

                _watchTimer = new System.Windows.Forms.Timer();
                _watchTimer.Interval = 1000;
                _watchTimer.Tick += delegate
                {
                    if (_closingRequested && (DateTime.UtcNow - _closingRequestedUtc).TotalSeconds >= 3.5)
                    {
                        ExitCleanly();
                        return;
                    }
                    try
                    {
                        if (_browserProc != null && _browserProc.HasExited && (DateTime.UtcNow - _lastHeartbeatUtc).TotalSeconds >= 5.0)
                        {
                            ExitCleanly();
                        }
                    }
                    catch { }
                };
                _watchTimer.Start();
            }

            private void ExitCleanly()
            {
                _watchTimer.Stop();
                _trayIcon.Visible = false;
                _trayIcon.Dispose();
                ShutdownAndExit();
            }
        }
    }
}
`
  );
}

// ==================== PURE-NODE PKZIP ARCHIVE WRITER ====================
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZipBuffer(entries: { name: string; data: Buffer }[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const raw = entry.data;
    const compressed = zlib.deflateRawSync(raw);
    const sum = crc32(raw);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(sum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(sum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export function compileWindowsExeOrKit(input: ExeBuildInput): ExeBuildResult {
  const safeSlug =
    input.username.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^_+|_+$/g, '') || 'teacher';
  const prefix = input.isTrial ? 'ClassArena_TRIAL' : 'ClassArena';
  const exeFilename = `${prefix}_${safeSlug}_${input.durationDays}d.exe`;

  const gz = zlib.gzipSync(Buffer.from(input.encryptedHtml, 'utf8'));
  const xorKey = crypto.randomBytes(32);
  const masked = Buffer.allocUnsafe(gz.length);
  for (let i = 0; i < gz.length; i++) {
    masked[i] = gz[i] ^ xorKey[i % xorKey.length];
  }

  const csSource = buildLauncherCSharpSource({
    bundleId: input.bundleId,
    username: input.username,
    fullName: input.fullName,
    preferredPort: computeDeterministicPort(input.bundleId),
    xorKeyBase64: xorKey.toString('base64'),
    isTrial: input.isTrial,
    disableBackup: input.disableBackup,
  });

  const cscPath = findWindowsCscPath();
  if (cscPath) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppt-exe-'));
    try {
      const csPath = path.join(tmpDir, 'ClassArenaLauncher.cs');
      const payloadPath = path.join(tmpDir, 'ClassArenaPayload.bin');
      const outExePath = path.join(tmpDir, exeFilename);

      fs.writeFileSync(csPath, csSource, 'utf8');
      fs.writeFileSync(payloadPath, masked);

      execFileSync(
        cscPath,
        [
          '/nologo',
          '/utf8output',
          '/target:winexe',
          '/optimize+',
          `/out:${outExePath}`,
          `/resource:${payloadPath},ClassArenaPayload.bin`,
          '/reference:System.dll',
          '/reference:System.Core.dll',
          '/reference:System.Drawing.dll',
          '/reference:System.Windows.Forms.dll',
          csPath,
        ],
        { stdio: 'pipe', timeout: 30000 }
      );

      const exeBuffer = fs.readFileSync(outExePath);
      return {
        mode: 'exe',
        filename: exeFilename,
        mimeType: 'application/vnd.microsoft.portable-executable',
        buffer: exeBuffer,
      };
    } catch (cscErr) {
      console.warn(
        'Direct csc.exe compilation failed; falling back to Windows EXE Builder ZIP kit:',
        cscErr
      );
    } finally {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // ignore cleanup failure
      }
    }
  }

  const batScript = [
    '@echo off',
    'cd /d "%~dp0"',
    'set "CSC="',
    'if exist "%WINDIR%\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe" set "CSC=%WINDIR%\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe"',
    'if "%CSC%"=="" if exist "%WINDIR%\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe" set "CSC=%WINDIR%\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe"',
    'if "%CSC%"=="" (',
    '  echo [ERROR] .NET Framework 4.0 csc.exe was not found on this Windows PC.',
    '  pause',
    '  exit /b 1',
    ')',
    `echo Building ${exeFilename} ...`,
    `"%CSC%" /nologo /utf8output /target:winexe /optimize+ /out:"${exeFilename}" /resource:ClassArenaPayload.bin,ClassArenaPayload.bin /reference:System.dll /reference:System.Core.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll ClassArenaLauncher.cs`,
    'if errorlevel 1 (',
    '  echo [ERROR] Failed to compile EXE.',
    '  pause',
    '  exit /b 1',
    ')',
    'del /f /q ClassArenaLauncher.cs ClassArenaPayload.bin README.txt >nul 2>&1',
    `echo [OK] Created ${exeFilename} successfully!`,
    'echo You can now delete Build_EXE.bat and distribute the .exe file.',
    'pause',
    '',
  ].join('\r\n');

  const readmeTxt = [
    'PPT Class Arena — Protected Windows EXE Builder',
    '=================================================',
    '',
    'Arabic:',
    `1. فك ضغط هذا الملف في مجلد على جهاز ويندوز.`,
    `2. اضغط مرتين على Build_EXE.bat ليتم بناء ملف التشغيل الوحيد: ${exeFilename}`,
    '   (يستخدم مترجم ويندوز المدمج ولا يحتاج إنترنت أو Node.js).',
    '3. انسخ ملف الـ EXE للمعلم — عند تشغيله سيحفظ ملف النسخة الاحتياطية JSON تلقائياً في نفس مجلد الـ EXE.',
    '',
    'English:',
    '1. Extract this archive to any folder on Windows 10/11.',
    `2. Double-click Build_EXE.bat to compile the standalone ${exeFilename} in 1 second.`,
    '3. Distribute the compiled .exe file — it auto-saves JSON backups directly beside itself.',
    '',
  ].join('\r\n');

  const zipBuffer = createZipBuffer([
    { name: 'Build_EXE.bat', data: Buffer.from(batScript, 'utf8') },
    { name: 'ClassArenaLauncher.cs', data: Buffer.from(csSource, 'utf8') },
    { name: 'ClassArenaPayload.bin', data: masked },
    { name: 'README.txt', data: Buffer.from(readmeTxt, 'utf8') },
  ]);

  return {
    mode: 'kit',
    filename: `${prefix}_${safeSlug}_${input.durationDays}d_EXE_Kit.zip`,
    mimeType: 'application/zip',
    buffer: zipBuffer,
  };
}
