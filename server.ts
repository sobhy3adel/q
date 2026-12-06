import 'dotenv/config';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

const execFileAsync = promisify(execFile);
import {
  buildEncryptedOfflineHtml,
  createDeviceActivationKey,
  parseDeviceRequestCode,
} from './server/offlineCrypto.ts';
import {
  compileWindowsExeOrKit,
  findWindowsCscPath,
} from './server/exeBuilder.ts';
import {
  checkBackendHealth,
  createTeacher,
  deleteTeacher,
  findTeacherById,
  findTeacherByUsername,
  getAdminPassHash,
  getOfflineBundleMeta,
  getPublicTrialConfig,
  getSessionSecret,
  hashPassword,
  listTeachers,
  normalizeTrialLimits,
  recordOfflineExport,
  recordTeacherLogin,
  saveOfflineBundleMeta,
  setAdminPassHash,
  setPublicTrialConfig,
  updateTeacher,
  verifyPassword,
} from './server/accountStore.ts';
import type { TeacherAccountRecord, TrialLimitsRecord } from './server/accountStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DIST_DIR = path.resolve(__dirname, 'dist');
const DIST_OFFLINE_DIR = path.resolve(__dirname, 'dist-offline');
const DIST_OFFLINE_TRIAL_DIR = path.resolve(__dirname, 'dist-offline-trial');
const BACKUPS_DIR = path.resolve(__dirname, 'backups');
const SCHEMA_SQL_PATH = path.resolve(__dirname, 'supabase', 'schema.sql');

const APP_LOGO_URL =
  'https://yvwgbcmavsjfhnpaztwv.supabase.co/storage/v1/object/public/Storage/leaguelogo%20(1).png';
const PPT_LOGO_URL =
  'https://yvwgbcmavsjfhnpaztwv.supabase.co/storage/v1/object/public/Storage/Picture3%20(1).png';

interface TokenPayload {
  role: 'admin' | 'teacher';
  sub: string;
  exp: number;
  iat: number;
  trial?: TrialLimitsRecord;
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(payload: TokenPayload, secret: string): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string, secret: string): TokenPayload | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const data = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function sanitizeTeacher(rec: TeacherAccountRecord) {
  return {
    id: rec.id,
    fullName: rec.fullName,
    username: rec.username,
    expiresAt: rec.expiresAt,
    active: rec.active,
    notes: rec.notes,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
    lastLoginAt: rec.lastLoginAt,
    offlineExportsCount: rec.offlineExportsCount,
    lastOfflineExportAt: rec.lastOfflineExportAt,
    ...(rec.trial ? { trial: rec.trial } : {}),
  };
}

// Simple per-IP rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(req: Request, res: Response, maxAttempts = 25): boolean {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  entry.count += 1;
  if (entry.count > maxAttempts) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
    return false;
  }
  return true;
}

const cachedOfflineAssets: Record<'full' | 'trial', { appJs: string; appCss: string } | null> = {
  full: null,
  trial: null,
};
const offlineAssetsPromises: Record<
  'full' | 'trial',
  Promise<{ appJs: string; appCss: string }> | null
> = {
  full: null,
  trial: null,
};

async function ensureOfflineAssets(
  variant: 'full' | 'trial' = 'full'
): Promise<{ appJs: string; appCss: string }> {
  const outDir = variant === 'trial' ? DIST_OFFLINE_TRIAL_DIR : DIST_OFFLINE_DIR;
  const jsPath = path.resolve(outDir, 'assets', 'offline.js');
  const cssPath = path.resolve(outDir, 'assets', 'offline.css');
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd && fs.existsSync(jsPath) && fs.existsSync(cssPath)) {
    return {
      appJs: fs.readFileSync(jsPath, 'utf8'),
      appCss: fs.readFileSync(cssPath, 'utf8'),
    };
  }
  if (cachedOfflineAssets[variant]) return cachedOfflineAssets[variant]!;
  if (offlineAssetsPromises[variant]) return offlineAssetsPromises[variant]!;

  offlineAssetsPromises[variant] = (async () => {
    const viteBin = path.resolve(__dirname, 'node_modules', 'vite', 'bin', 'vite.js');
    const offlineConfig = path.resolve(__dirname, 'vite.offline.config.ts');

    try {
      await execFileAsync(
        process.execPath,
        [viteBin, 'build', '--config', offlineConfig],
        {
          cwd: __dirname,
          env: {
            ...process.env,
            PPT_TRIAL_BUILD: variant === 'trial' ? '1' : '0',
          },
          maxBuffer: 10 * 1024 * 1024,
          timeout: 120000,
        }
      );
    } catch (buildErr) {
      if (!(fs.existsSync(jsPath) && fs.existsSync(cssPath))) {
        throw buildErr;
      }
      console.warn(
        `Offline (${variant}) bundle rebuild skipped, using existing assets:`,
        buildErr
      );
    }

    const appJs = fs.existsSync(jsPath) ? fs.readFileSync(jsPath, 'utf8') : '';
    const appCss = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
    if (!appJs) {
      throw new Error(`Offline (${variant}) bundle failed to compile.`);
    }
    cachedOfflineAssets[variant] = { appJs, appCss };
    return cachedOfflineAssets[variant]!;
  })();

  try {
    return await offlineAssetsPromises[variant]!;
  } finally {
    offlineAssetsPromises[variant] = null;
  }
}

let cachedLogos: { appLogoDataUrl: string; pptLogoDataUrl: string } | null = null;
async function fetchLogoAsDataUrl(url: string): Promise<string> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) return url;
    const contentType = resp.headers.get('content-type') || 'image/png';
    const arrBuf = await resp.arrayBuffer();
    const b64 = Buffer.from(arrBuf).toString('base64');
    return `data:${contentType};base64,${b64}`;
  } catch {
    return url;
  }
}

async function getEmbeddedLogos(): Promise<{ appLogoDataUrl: string; pptLogoDataUrl: string }> {
  if (cachedLogos && cachedLogos.appLogoDataUrl.startsWith('data:')) {
    return cachedLogos;
  }
  const [appLogoDataUrl, pptLogoDataUrl] = await Promise.all([
    fetchLogoAsDataUrl(APP_LOGO_URL),
    fetchLogoAsDataUrl(PPT_LOGO_URL),
  ]);
  cachedLogos = { appLogoDataUrl, pptLogoDataUrl };
  return cachedLogos;
}

function getEnvAdminPasscode(): string | null {
  const val = process.env.ADMIN_PASSCODE?.trim();
  return val && val.length > 0 ? val : null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  const requireAdmin = async (req: AuthedRequest, res: Response, next: NextFunction) => {
    const token = extractBearer(req);
    if (!token) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const secret = await getSessionSecret();
    const payload = verifyToken(token, secret);
    if (!payload || payload.role !== 'admin') {
      res.status(401).json({ error: 'Session expired or invalid' });
      return;
    }
    req.auth = payload;
    next();
  };

  // ==================== ADMIN AUTH ROUTES ====================
  app.get('/api/admin/status', async (_req, res) => {
    try {
      const envPass = getEnvAdminPasscode();
      const [storedHash, health] = await Promise.all([
        getAdminPassHash(),
        checkBackendHealth(),
      ]);
      res.json({
        configured: Boolean(envPass || storedHash),
        envManaged: Boolean(envPass),
        storageMode: health.storageMode,
        supabaseReady: health.supabaseReady,
        schemaError: health.schemaError,
        canCompileExeDirectly: Boolean(findWindowsCscPath()),
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to inspect admin status.' });
    }
  });

  app.post('/api/admin/setup', async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    try {
      const existingHash = await getAdminPassHash();
      if (getEnvAdminPasscode() || existingHash) {
        res.status(409).json({ error: 'Admin passcode is already configured.' });
        return;
      }
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (passcode.length < 6) {
        res.status(400).json({ error: 'Passcode must be at least 6 characters.' });
        return;
      }

      await setAdminPassHash(hashPassword(passcode));
      const secret = await getSessionSecret();
      const now = Date.now();
      const token = signToken(
        { role: 'admin', sub: 'admin', iat: now, exp: now + 12 * 3600 * 1000 },
        secret
      );
      res.status(201).json({ token });
    } catch (err) {
      console.error('Admin setup failed:', err);
      res.status(500).json({ error: 'Failed to initialize admin account.' });
    }
  });

  app.post('/api/admin/login', async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (!passcode) {
        res.status(400).json({ error: 'Passcode is required.' });
        return;
      }
      const envPass = getEnvAdminPasscode();
      const storedHash = envPass ? null : await getAdminPassHash();

      let valid = false;
      if (envPass) {
        valid = constantTimeCompareStrings(passcode, envPass);
      } else if (storedHash) {
        valid = verifyPassword(passcode, storedHash);
      } else {
        res.status(400).json({ error: 'Admin portal is not initialized yet.' });
        return;
      }

      if (!valid) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }

      const secret = await getSessionSecret();
      const now = Date.now();
      const token = signToken(
        { role: 'admin', sub: 'admin', iat: now, exp: now + 12 * 3600 * 1000 },
        secret
      );
      res.json({ token });
    } catch (err) {
      console.error('Admin login failed:', err);
      res.status(500).json({ error: 'Admin login failed.' });
    }
  });

  app.get('/api/admin/sql', requireAdmin, (_req, res) => {
    try {
      const sql = fs.existsSync(SCHEMA_SQL_PATH)
        ? fs.readFileSync(SCHEMA_SQL_PATH, 'utf8')
        : '';
      res.json({ sql });
    } catch {
      res.status(500).json({ error: 'Could not read SQL schema file.' });
    }
  });

  // ==================== ADMIN ACCOUNT MANAGEMENT ====================
  app.get('/api/admin/accounts', requireAdmin, async (_req, res) => {
    try {
      const teachers = await listTeachers();
      res.json({ accounts: teachers.map(sanitizeTeacher) });
    } catch (err) {
      console.error('List accounts failed:', err);
      res.status(500).json({ error: 'Failed to load accounts from database.' });
    }
  });

  app.post('/api/admin/accounts', requireAdmin, async (req, res) => {
    try {
      const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
      const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const notes =
        typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 300) : '';
      const active = req.body?.active !== false;

      if (!fullName || fullName.length < 2) {
        res.status(400).json({ error: 'Teacher full name is required.' });
        return;
      }
      if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
        res.status(400).json({
          error:
            'Username must be 3–40 characters using English letters, numbers, dot, dash, or underscore.',
        });
        return;
      }
      if (password.length < 4) {
        res.status(400).json({ error: 'Password must be at least 4 characters.' });
        return;
      }

      const now = Date.now();
      let expiresAt: number;
      if (typeof req.body?.expiresAt === 'number' && Number.isFinite(req.body.expiresAt)) {
        expiresAt = req.body.expiresAt;
      } else {
        const days = Number(req.body?.durationDays);
        if (!Number.isFinite(days) || days <= 0 || days > 3650) {
          res.status(400).json({ error: 'Valid duration (1 to 3650 days) is required.' });
          return;
        }
        expiresAt = now + Math.round(days * 86400000);
      }

      const existing = await findTeacherByUsername(username);
      if (existing) {
        res.status(409).json({ error: 'Username already exists.' });
        return;
      }

      const trial = normalizeTrialLimits(req.body?.trial);
      const record = await createTeacher({
        fullName,
        username,
        password,
        expiresAt,
        active,
        notes,
        trial,
      });
      res.status(201).json({ account: sanitizeTeacher(record) });
    } catch (err) {
      console.error('Create account failed:', err);
      res.status(500).json({ error: 'Failed to create teacher account.' });
    }
  });

  app.get('/api/admin/trial-settings', requireAdmin, async (_req, res) => {
    try {
      const config = await getPublicTrialConfig();
      res.json({ config });
    } catch {
      res.status(500).json({ error: 'Failed to read public trial settings.' });
    }
  });

  app.put('/api/admin/trial-settings', requireAdmin, async (req, res) => {
    try {
      const config = await setPublicTrialConfig(req.body || {});
      res.json({ config });
    } catch {
      res.status(500).json({ error: 'Failed to save public trial settings.' });
    }
  });

  app.patch('/api/admin/accounts/:id', requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '');
      const existing = await findTeacherById(id);
      if (!existing) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      const now = Date.now();
      const patch: {
        fullName?: string;
        active?: boolean;
        notes?: string;
        password?: string;
        expiresAt?: number;
        trial?: TrialLimitsRecord | null;
      } = {};

      if (typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2) {
        patch.fullName = req.body.fullName.trim();
      }
      if (typeof req.body?.active === 'boolean') {
        patch.active = req.body.active;
      }
      if (typeof req.body?.notes === 'string') {
        patch.notes = req.body.notes.trim().slice(0, 300);
      }
      if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
        if (req.body.password.length < 4) {
          res.status(400).json({ error: 'New password must be at least 4 characters.' });
          return;
        }
        patch.password = req.body.password;
      }
      if (typeof req.body?.expiresAt === 'number' && Number.isFinite(req.body.expiresAt)) {
        patch.expiresAt = req.body.expiresAt;
      } else if (
        typeof req.body?.extendDays === 'number' &&
        Number.isFinite(req.body.extendDays)
      ) {
        const base = Math.max(now, existing.expiresAt);
        patch.expiresAt = base + Math.round(req.body.extendDays * 86400000);
      } else if (
        typeof req.body?.durationDays === 'number' &&
        Number.isFinite(req.body.durationDays) &&
        req.body.durationDays > 0
      ) {
        patch.expiresAt = now + Math.round(req.body.durationDays * 86400000);
      }
      if (req.body?.trial !== undefined) {
        patch.trial = req.body.trial ? normalizeTrialLimits(req.body.trial) || null : null;
      }

      const updated = await updateTeacher(id, patch);
      if (!updated) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      res.json({ account: sanitizeTeacher(updated) });
    } catch (err) {
      console.error('Update account failed:', err);
      res.status(500).json({ error: 'Failed to update teacher account.' });
    }
  });

  app.delete('/api/admin/accounts/:id', requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '');
      const removed = await deleteTeacher(id);
      if (!removed) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete account failed:', err);
      res.status(500).json({ error: 'Failed to delete teacher account.' });
    }
  });

  // ==================== ENCRYPTED OFFLINE HTML PACKAGER & DEVICE ACTIVATION ====================
  app.post('/api/admin/export-offline', requireAdmin, async (req, res) => {
    try {
      const accountId =
        typeof req.body?.accountId === 'string' ? req.body.accountId.trim() : '';

      let account: TeacherAccountRecord | null = null;
      if (accountId) {
        account = await findTeacherById(accountId);
        if (!account) {
          res.status(404).json({ error: 'Account not found.' });
          return;
        }
      }

      const fullName =
        (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) ||
        account?.fullName ||
        'Teacher';
      const username =
        (typeof req.body?.username === 'string' && req.body.username.trim()) ||
        account?.username ||
        'offline_teacher';

      const now = Date.now();
      let expiresAt: number;
      if (typeof req.body?.expiresAt === 'number' && Number.isFinite(req.body.expiresAt)) {
        expiresAt = req.body.expiresAt;
      } else if (
        typeof req.body?.durationDays === 'number' &&
        Number.isFinite(req.body.durationDays) &&
        req.body.durationDays > 0
      ) {
        expiresAt = now + Math.round(req.body.durationDays * 86400000);
      } else if (account) {
        expiresAt = account.expiresAt;
      } else {
        expiresAt = now + 30 * 86400000;
      }

      if (expiresAt <= now) {
        res.status(400).json({ error: 'Expiration date must be in the future.' });
        return;
      }

      const requestedTrial =
        req.body?.trial !== undefined
          ? normalizeTrialLimits(req.body.trial)
          : account?.trial;
      const licenseMode: 'device' | 'trial-open' =
        req.body?.licenseMode === 'trial-open' && requestedTrial?.isTrial
          ? 'trial-open'
          : 'device';
      const assetVariant: 'full' | 'trial' = requestedTrial?.isTrial ? 'trial' : 'full';

      const durationDays = Math.max(1, Math.ceil((expiresAt - now) / 86400000));
      const [{ appJs, appCss }, { appLogoDataUrl, pptLogoDataUrl }, serverSecret] =
        await Promise.all([
          ensureOfflineAssets(assetVariant),
          getEmbeddedLogos(),
          getSessionSecret(),
        ]);

      const issuedAtSec = Math.floor(now / 1000);
      const expiresAtSec = Math.floor(expiresAt / 1000);
      const bundleId = crypto.randomBytes(4).toString('hex');
      const html = buildEncryptedOfflineHtml({
        bundleId,
        username,
        fullName,
        serverSecret,
        issuedAt: issuedAtSec * 1000,
        expiresAt: expiresAtSec * 1000,
        durationDays,
        appJs,
        appCss,
        appLogoDataUrl,
        pptLogoDataUrl,
        licenseMode,
        trial: requestedTrial,
      });

      await saveOfflineBundleMeta({
        bundleId,
        username,
        fullName,
        accountId: account?.id || null,
        issuedAt: issuedAtSec * 1000,
        expiresAt: expiresAtSec * 1000,
        issuedAtSec,
        expiresAtSec,
        licenseMode,
        ...(requestedTrial ? { trial: requestedTrial } : {}),
      });

      let updatedAccount: TeacherAccountRecord | null = null;
      if (account) {
        updatedAccount = await recordOfflineExport(account.id);
      }

      const safeSlug = username.replace(/[^a-zA-Z0-9._-]/g, '_');
      const prefix = requestedTrial?.isTrial ? 'ClassArena_TRIAL' : 'ClassArena';
      const filename = `${prefix}_${safeSlug}_${durationDays}d_Offline.html`;

      res.json({
        filename,
        bundleId,
        html,
        expiresAt: expiresAtSec * 1000,
        durationDays,
        licenseMode,
        trial: requestedTrial || null,
        account: updatedAccount ? sanitizeTeacher(updatedAccount) : null,
      });
    } catch (err) {
      console.error('Offline export failed:', err);
      res.status(500).json({ error: 'Failed to generate encrypted offline package.' });
    }
  });

  app.post('/api/admin/export-offline-exe', requireAdmin, async (req, res) => {
    try {
      const accountId =
        typeof req.body?.accountId === 'string' ? req.body.accountId.trim() : '';

      let account: TeacherAccountRecord | null = null;
      if (accountId) {
        account = await findTeacherById(accountId);
        if (!account) {
          res.status(404).json({ error: 'Account not found.' });
          return;
        }
      }

      const fullName =
        (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) ||
        account?.fullName ||
        'Teacher';
      const username =
        (typeof req.body?.username === 'string' && req.body.username.trim()) ||
        account?.username ||
        'offline_teacher';

      const now = Date.now();
      let expiresAt: number;
      if (typeof req.body?.expiresAt === 'number' && Number.isFinite(req.body.expiresAt)) {
        expiresAt = req.body.expiresAt;
      } else if (
        typeof req.body?.durationDays === 'number' &&
        Number.isFinite(req.body.durationDays) &&
        req.body.durationDays > 0
      ) {
        expiresAt = now + Math.round(req.body.durationDays * 86400000);
      } else if (account) {
        expiresAt = account.expiresAt;
      } else {
        expiresAt = now + 30 * 86400000;
      }

      if (expiresAt <= now) {
        res.status(400).json({ error: 'Expiration date must be in the future.' });
        return;
      }

      const requestedTrial =
        req.body?.trial !== undefined
          ? normalizeTrialLimits(req.body.trial)
          : account?.trial;
      const licenseMode: 'device' | 'trial-open' =
        req.body?.licenseMode === 'trial-open' && requestedTrial?.isTrial
          ? 'trial-open'
          : 'device';
      const assetVariant: 'full' | 'trial' = requestedTrial?.isTrial ? 'trial' : 'full';

      const durationDays = Math.max(1, Math.ceil((expiresAt - now) / 86400000));
      const [{ appJs, appCss }, { appLogoDataUrl, pptLogoDataUrl }, serverSecret] =
        await Promise.all([
          ensureOfflineAssets(assetVariant),
          getEmbeddedLogos(),
          getSessionSecret(),
        ]);

      const issuedAtSec = Math.floor(now / 1000);
      const expiresAtSec = Math.floor(expiresAt / 1000);
      const bundleId = crypto.randomBytes(4).toString('hex');
      const html = buildEncryptedOfflineHtml({
        bundleId,
        username,
        fullName,
        serverSecret,
        issuedAt: issuedAtSec * 1000,
        expiresAt: expiresAtSec * 1000,
        durationDays,
        appJs,
        appCss,
        appLogoDataUrl,
        pptLogoDataUrl,
        licenseMode,
        trial: requestedTrial,
      });

      const exeResult = compileWindowsExeOrKit({
        bundleId,
        username,
        fullName,
        durationDays,
        encryptedHtml: html,
        isTrial: Boolean(requestedTrial?.isTrial),
        disableBackup: Boolean(requestedTrial?.isTrial && requestedTrial.disableBackupExport),
      });

      try {
        await saveOfflineBundleMeta({
          bundleId,
          username,
          fullName,
          accountId: account?.id || null,
          issuedAt: issuedAtSec * 1000,
          expiresAt: expiresAtSec * 1000,
          issuedAtSec,
          expiresAtSec,
          licenseMode,
          ...(requestedTrial ? { trial: requestedTrial } : {}),
        });
      } catch (metaErr) {
        console.warn('Non-fatal: failed to persist offline EXE bundle meta:', metaErr);
      }

      let updatedAccount: TeacherAccountRecord | null = null;
      if (account) {
        try {
          updatedAccount = await recordOfflineExport(account.id);
        } catch (recErr) {
          console.warn('Non-fatal: failed to increment offline export count:', recErr);
        }
      }

      res.json({
        mode: exeResult.mode,
        filename: exeResult.filename,
        mimeType: exeResult.mimeType,
        dataBase64: exeResult.buffer.toString('base64'),
        bundleId,
        expiresAt: expiresAtSec * 1000,
        durationDays,
        licenseMode,
        trial: requestedTrial || null,
        account: updatedAccount ? sanitizeTeacher(updatedAccount) : null,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err || '');
      console.error('Offline EXE export failed:', err);
      res.status(500).json({
        error: detail
          ? `Failed to generate protected Windows EXE package: ${detail}`
          : 'Failed to generate protected Windows EXE package.',
      });
    }
  });

  app.post('/api/admin/activate-offline', requireAdmin, async (req, res) => {
    try {
      const requestCode =
        typeof req.body?.requestCode === 'string' ? req.body.requestCode.trim() : '';
      if (!requestCode) {
        res.status(400).json({ error: 'Device request code is required.' });
        return;
      }

      const decoded = parseDeviceRequestCode(requestCode);
      if (!decoded) {
        res.status(400).json({ error: 'Invalid or corrupted device request code.' });
        return;
      }

      const meta = await getOfflineBundleMeta(decoded.bundleId);
      if (!meta) {
        res.status(404).json({
          error:
            'Offline package record was not found for this code. Export a fresh offline HTML file from this Admin Portal.',
        });
        return;
      }

      const issuedAtSec =
        typeof meta.issuedAtSec === 'number'
          ? meta.issuedAtSec
          : Math.floor(meta.issuedAt / 1000);
      const expiresAtSec =
        typeof meta.expiresAtSec === 'number'
          ? meta.expiresAtSec
          : Math.floor(meta.expiresAt / 1000);

      const previewOnly = Boolean(req.body?.previewOnly);
      if (previewOnly) {
        res.json({
          bundleId: decoded.bundleId,
          deviceTagHex: decoded.deviceTagHex,
          issuedAt: issuedAtSec * 1000,
          expiresAt: expiresAtSec * 1000,
          meta,
        });
        return;
      }

      const serverSecret = await getSessionSecret();
      const result = createDeviceActivationKey(requestCode, serverSecret, {
        issuedAtSec,
        expiresAtSec,
      });
      if (!result) {
        res.status(400).json({ error: 'Invalid or corrupted device request code.' });
        return;
      }

      res.json({
        activationKey: result.activationKey,
        bundleId: result.decoded.bundleId,
        deviceTagHex: result.decoded.deviceTagHex,
        issuedAt: issuedAtSec * 1000,
        expiresAt: expiresAtSec * 1000,
        meta,
      });
    } catch (err) {
      console.error('Device activation key generation failed:', err);
      res.status(500).json({ error: 'Failed to generate activation key.' });
    }
  });

  // ==================== TEACHER AUTH ROUTES ====================
  app.get('/api/teacher/trial-config', async (_req, res) => {
    try {
      const config = await getPublicTrialConfig();
      res.json({ config });
    } catch {
      res.json({
        config: {
          enabled: false,
          durationHours: 72,
          maxClasses: 1,
          maxStudents: 6,
          disableBackupExport: true,
        },
      });
    }
  });

  app.post('/api/teacher/trial-session', async (req, res) => {
    if (!checkRateLimit(req, res, 30)) return;
    try {
      const cfg = await getPublicTrialConfig();
      if (!cfg.enabled) {
        res.status(403).json({
          errorCode: 'TRIAL_DISABLED',
          error: 'Public free trial is not enabled by administration.',
        });
        return;
      }

      const now = Date.now();
      const expiresAt = now + cfg.durationHours * 3600 * 1000;
      const trial: TrialLimitsRecord = {
        isTrial: true,
        maxClasses: cfg.maxClasses,
        maxStudents: cfg.maxStudents,
        disableBackupExport: cfg.disableBackupExport,
      };
      const secret = await getSessionSecret();
      const token = signToken(
        { role: 'teacher', sub: 'public_trial', iat: now, exp: expiresAt, trial },
        secret
      );

      res.json({
        token,
        teacher: {
          id: 'public_trial',
          fullName: 'معلم تجربة مجانية',
          username: 'free_trial',
          expiresAt,
          trial,
        },
      });
    } catch (err) {
      console.error('Public trial session failed:', err);
      res.status(500).json({ errorCode: 'SERVER_ERROR', error: 'Failed to start trial.' });
    }
  });

  app.post('/api/teacher/login', async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    try {
      const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!username || !password) {
        res
          .status(400)
          .json({ errorCode: 'MISSING_FIELDS', error: 'Username and password required.' });
        return;
      }

      const record = await findTeacherByUsername(username);
      if (!record || !verifyPassword(password, record.passwordHash)) {
        res
          .status(401)
          .json({ errorCode: 'INVALID_CREDENTIALS', error: 'Invalid username or password.' });
        return;
      }

      if (!record.active) {
        res
          .status(403)
          .json({ errorCode: 'ACCOUNT_SUSPENDED', error: 'Account is suspended.' });
        return;
      }

      const now = Date.now();
      if (now > record.expiresAt) {
        res.status(403).json({ errorCode: 'ACCOUNT_EXPIRED', error: 'Account has expired.' });
        return;
      }

      await recordTeacherLogin(record.id);

      const secret = await getSessionSecret();
      const tokenExp = Math.min(now + 12 * 3600 * 1000, record.expiresAt);
      const token = signToken(
        { role: 'teacher', sub: record.id, iat: now, exp: tokenExp },
        secret
      );

      res.json({
        token,
        teacher: {
          id: record.id,
          fullName: record.fullName,
          username: record.username,
          expiresAt: record.expiresAt,
          ...(record.trial ? { trial: record.trial } : {}),
        },
      });
    } catch (err) {
      console.error('Teacher login failed:', err);
      res.status(500).json({ errorCode: 'SERVER_ERROR', error: 'Authentication service error.' });
    }
  });

  app.get('/api/teacher/me', async (req, res) => {
    try {
      const token = extractBearer(req);
      if (!token) {
        res.status(401).json({ errorCode: 'UNAUTHORIZED', error: 'Missing token' });
        return;
      }
      const secret = await getSessionSecret();
      const payload = verifyToken(token, secret);
      if (!payload || payload.role !== 'teacher') {
        res.status(401).json({ errorCode: 'UNAUTHORIZED', error: 'Invalid session' });
        return;
      }

      if (payload.sub === 'public_trial') {
        const cfg = await getPublicTrialConfig();
        if (!cfg.enabled) {
          res.status(403).json({ errorCode: 'TRIAL_DISABLED', error: 'Trial ended' });
          return;
        }
        const trial: TrialLimitsRecord = payload.trial || {
          isTrial: true,
          maxClasses: cfg.maxClasses,
          maxStudents: cfg.maxStudents,
          disableBackupExport: cfg.disableBackupExport,
        };
        res.json({
          teacher: {
            id: 'public_trial',
            fullName: 'معلم تجربة مجانية',
            username: 'free_trial',
            expiresAt: payload.exp,
            trial,
          },
        });
        return;
      }

      const record = await findTeacherById(payload.sub);
      if (!record) {
        res.status(401).json({ errorCode: 'UNAUTHORIZED', error: 'Account removed' });
        return;
      }
      if (!record.active) {
        res.status(403).json({ errorCode: 'ACCOUNT_SUSPENDED', error: 'Account suspended' });
        return;
      }
      if (Date.now() > record.expiresAt) {
        res.status(403).json({ errorCode: 'ACCOUNT_EXPIRED', error: 'Account expired' });
        return;
      }

      res.json({
        teacher: {
          id: record.id,
          fullName: record.fullName,
          username: record.username,
          expiresAt: record.expiresAt,
          ...(record.trial ? { trial: record.trial } : {}),
        },
      });
    } catch (err) {
      console.error('Teacher session check failed:', err);
      res.status(500).json({ errorCode: 'SERVER_ERROR', error: 'Session verification failed.' });
    }
  });

  // ==================== LOCAL BACKUP BRIDGE ====================
  const safeBackupFilename = (raw?: unknown) => {
    const stripped = String(raw || '')
      .trim()
      .replace(/\.json$/i, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!stripped || /^ClassArena_.+_Backup$/i.test(stripped)) {
      return 'ClassArena_Backup.json';
    }
    return `${stripped}.json`;
  };

  const isLocalHostRequest = (req: Request) => {
    const host = String(req.hostname || req.headers.host || '').toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.startsWith('localhost:') || host.startsWith('127.0.0.1:');
  };

  app.get('/__offline_backup', (req, res) => {
    try {
      const file = safeBackupFilename(req.query?.filename);
      const target = path.resolve(BACKUPS_DIR, file);
      let snapshot: unknown = null;
      if (fs.existsSync(target)) {
        try {
          snapshot = JSON.parse(fs.readFileSync(target, 'utf8'));
        } catch {
          snapshot = null;
        }
      }
      res.json({
        ok: true,
        bridge: isLocalHostRequest(req) ? 'ppt-local-folder' : undefined,
        mode: 'same-folder',
        file,
        snapshot,
      });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  app.post('/__offline_backup', (req, res) => {
    try {
      const body = req.body as {
        backupName?: unknown;
        classes?: unknown[];
        deletedClasses?: unknown[];
      } | null;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ ok: false });
        return;
      }
      const hasClasses = Array.isArray(body.classes) && body.classes.length > 0;
      const hasDeleted = Array.isArray(body.deletedClasses) && body.deletedClasses.length > 0;
      if (!hasClasses && !hasDeleted) {
        res.json({ ok: true, skippedEmpty: true });
        return;
      }
      const requestedName =
        typeof body.backupName === 'string' && body.backupName.trim()
          ? body.backupName
          : req.query?.filename;
      const file = safeBackupFilename(requestedName);
      fs.mkdirSync(BACKUPS_DIR, { recursive: true });
      const target = path.resolve(BACKUPS_DIR, file);
      const tmp = `${target}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(body, null, 2), 'utf8');
      fs.renameSync(tmp, target);
      res.json({ ok: true, mode: 'same-folder', file });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  // ==================== STATIC & SPA ROUTING ====================
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });

    app.use((req, _res, next) => {
      if (req.url === '/admin' || req.url === '/admin/') {
        req.url = '/admin.html';
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get(['/admin', '/admin/', '/admin.html'], (_req, res) => {
      res.sendFile(path.resolve(DIST_DIR, 'admin.html'));
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Class Arena server running on http://0.0.0.0:${port}`);
    if (!isProd) {
      ensureOfflineAssets().catch(() => {});
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
