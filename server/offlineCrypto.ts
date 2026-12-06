import crypto from 'node:crypto';

import type { TrialLimitsRecord } from './accountStore.ts';

export interface OfflinePackagerInput {
  bundleId: string;
  username: string;
  fullName: string;
  serverSecret: string;
  issuedAt: number;
  expiresAt: number;
  durationDays: number;
  appJs: string;
  appCss: string;
  appLogoDataUrl: string;
  pptLogoDataUrl: string;
  licenseMode?: 'device' | 'trial-open';
  trial?: TrialLimitsRecord;
}

interface EncryptedEnvelopeV3 {
  v: 3;
  mode: 'device' | 'trial-open';
  bundleId: string;
  username: string;
  fullName: string;
  issuedAtSec: number;
  expiresAtSec: number;
  durationDays: number;
  salt: string;
  iv: string;
  mac: string;
  ct: string;
  appLogo: string;
  pptLogo: string;
  trial?: TrialLimitsRecord;
  openMask?: string;
}

function buildTrialAadTag(trial?: TrialLimitsRecord): string {
  if (!trial || !trial.isTrial) return '';
  return `T:${trial.maxClasses}:${trial.maxStudents}:${trial.disableBackupExport ? 1 : 0}`;
}

export interface DecodedDeviceRequest {
  bundleId: string;
  deviceTagHex: string;
  deviceTagBytes: Buffer;
}

export interface BundleTimingMeta {
  issuedAtSec: number;
  expiresAtSec: number;
}

const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const WRAP_PBKDF2_ITERATIONS = 5000;
const PAYLOAD_PBKDF2_ITERATIONS = 15000;

function uint32BE(n: number): Buffer {
  const b = Buffer.allocUnsafe(4);
  b.writeUInt32BE(n >>> 0, 0);
  return b;
}

export function normalizeCrockfordCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export function formatGroupedCode(clean: string, groupSize = 4): string {
  const parts: string[] = [];
  for (let i = 0; i < clean.length; i += groupSize) {
    parts.push(clean.slice(i, i + groupSize));
  }
  return parts.join('-');
}

export function encodeBase32Crockford(bytes: Uint8Array): string {
  let out = '';
  let buffer = 0;
  let bitsLeft = 0;
  for (let i = 0; i < bytes.length; i++) {
    buffer = (buffer << 8) | bytes[i];
    bitsLeft += 8;
    while (bitsLeft >= 5) {
      bitsLeft -= 5;
      out += CROCKFORD_ALPHABET[(buffer >>> bitsLeft) & 31];
    }
  }
  if (bitsLeft > 0) {
    out += CROCKFORD_ALPHABET[(buffer << (5 - bitsLeft)) & 31];
  }
  return out;
}

export function decodeBase32Crockford(raw: string, expectedByteLen: number): Buffer | null {
  const clean = normalizeCrockfordCode(raw);
  const expectedChars = Math.ceil((expectedByteLen * 8) / 5);
  if (clean.length !== expectedChars) return null;

  const out = Buffer.allocUnsafe(expectedByteLen);
  let buffer = 0;
  let bitsLeft = 0;
  let idx = 0;

  for (let i = 0; i < clean.length; i++) {
    const val = CROCKFORD_ALPHABET.indexOf(clean.charAt(i));
    if (val < 0) return null;
    buffer = (buffer << 5) | val;
    bitsLeft += 5;
    if (bitsLeft >= 8) {
      bitsLeft -= 8;
      if (idx < expectedByteLen) {
        out[idx++] = (buffer >>> bitsLeft) & 0xff;
      }
    }
  }

  if (idx !== expectedByteLen) return null;
  if (bitsLeft > 0 && (buffer & ((1 << bitsLeft) - 1)) !== 0) return null;
  return out;
}

export function deriveBundleSeedV3(
  serverSecret: string,
  bundleId: string,
  issuedAtSec: number,
  expiresAtSec: number
): Buffer {
  return crypto
    .createHmac('sha256', Buffer.from(serverSecret, 'utf8'))
    .update(`PPT-SEED-V3|${bundleId}|${issuedAtSec}|${expiresAtSec}`, 'utf8')
    .digest()
    .subarray(0, 10);
}

// 10 bytes (bundleId[4] + deviceTag[5] + checksum[1]) -> 16 Crockford chars: XXXX-XXXX-XXXX-XXXX
export function parseDeviceRequestCode(rawCode: string): DecodedDeviceRequest | null {
  const raw = decodeBase32Crockford(rawCode, 10);
  if (!raw) return null;

  const bundleIdBytes = raw.subarray(0, 4);
  const deviceTagBytes = Buffer.from(raw.subarray(4, 9));
  const checksumByte = raw[9];

  const expectedChecksum = crypto
    .createHash('sha256')
    .update(raw.subarray(0, 9))
    .digest()[0];
  if (expectedChecksum !== checksumByte) return null;

  return {
    bundleId: bundleIdBytes.toString('hex'),
    deviceTagHex: deviceTagBytes.toString('hex').toUpperCase(),
    deviceTagBytes,
  };
}

// 12 bytes (masked [bundleSeed[10], quickTag[2]]) -> 20 Crockford chars: XXXX-XXXX-XXXX-XXXX-XXXX
export function createDeviceActivationKey(
  rawRequestCode: string,
  serverSecret: string,
  timing: BundleTimingMeta
): { activationKey: string; decoded: DecodedDeviceRequest } | null {
  const decoded = parseDeviceRequestCode(rawRequestCode);
  if (!decoded) return null;

  const bundleSeed = deriveBundleSeedV3(
    serverSecret,
    decoded.bundleId,
    timing.issuedAtSec,
    timing.expiresAtSec
  );

  const bundleIdBytes = Buffer.from(decoded.bundleId, 'hex');
  const wrapSalt = Buffer.concat([
    Buffer.from('PPT-WRAP-V3|', 'utf8'),
    bundleIdBytes,
    uint32BE(timing.issuedAtSec),
    uint32BE(timing.expiresAtSec),
  ]);

  const wrapKey = crypto.pbkdf2Sync(
    decoded.deviceTagBytes,
    wrapSalt,
    WRAP_PBKDF2_ITERATIONS,
    32,
    'sha256'
  );

  const wrapMask = crypto
    .createHmac('sha256', wrapKey)
    .update('MASK-V3', 'utf8')
    .digest()
    .subarray(0, 12);

  const quickTag = crypto
    .createHmac('sha256', wrapKey)
    .update(Buffer.concat([bundleIdBytes, decoded.deviceTagBytes, bundleSeed]))
    .digest()
    .subarray(0, 2);

  const plainToken = Buffer.concat([bundleSeed, quickTag]);
  const maskedToken = Buffer.allocUnsafe(12);
  for (let i = 0; i < 12; i++) {
    maskedToken[i] = plainToken[i] ^ wrapMask[i];
  }

  return {
    activationKey: formatGroupedCode(encodeBase32Crockford(maskedToken), 4),
    decoded,
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJsonForScriptTag(json: string): string {
  return json.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function buildEncryptedOfflineHtml(input: OfflinePackagerInput): string {
  const issuedAtSec = Math.floor(input.issuedAt / 1000);
  const expiresAtSec = Math.floor(input.expiresAt / 1000);
  const issuedAtMs = issuedAtSec * 1000;
  const expiresAtMs = expiresAtSec * 1000;
  const trial = input.trial?.isTrial ? input.trial : undefined;
  const mode: 'device' | 'trial-open' =
    input.licenseMode === 'trial-open' && trial ? 'trial-open' : 'device';
  const trialTag = buildTrialAadTag(trial);

  const bundleSeed = deriveBundleSeedV3(
    input.serverSecret,
    input.bundleId,
    issuedAtSec,
    expiresAtSec
  );

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(16);

  const payloadKeys = crypto.pbkdf2Sync(
    bundleSeed,
    salt,
    PAYLOAD_PBKDF2_ITERATIONS,
    64,
    'sha256'
  );
  const encKey = payloadKeys.subarray(0, 32);
  const macKey = payloadKeys.subarray(32, 64);

  const innerPayload = JSON.stringify({
    license: {
      bundleId: input.bundleId,
      username: input.username,
      fullName: input.fullName,
      issuedAt: issuedAtMs,
      expiresAt: expiresAtMs,
      durationDays: input.durationDays,
      licenseMode: mode,
      ...(trial ? { trial } : {}),
      appLogoSrc: input.appLogoDataUrl,
      pptLogoSrc: input.pptLogoDataUrl,
    },
    appCss: input.appCss,
    appJs: input.appJs,
  });

  const cipher = crypto.createCipheriv('aes-256-ctr', encKey, iv);
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.from(innerPayload, 'utf8')),
    cipher.final(),
  ]);

  const aadSuffix = trialTag ? `${trialTag}|` : '';
  const aad = Buffer.from(
    `PPT-CLASS-ARENA-V3|${input.bundleId}|${input.username}|${issuedAtSec}|${expiresAtSec}|${aadSuffix}`,
    'utf8'
  );
  const mac = crypto
    .createHmac('sha256', macKey)
    .update(Buffer.concat([aad, salt, iv, ciphertext]))
    .digest('base64');

  let openMask: string | undefined;
  if (mode === 'trial-open') {
    const openWrapKey = crypto
      .createHash('sha256')
      .update(
        Buffer.concat([
          Buffer.from(
            `PPT-OPEN-TRIAL-V3|${input.bundleId}|${issuedAtSec}|${expiresAtSec}|${trialTag}|`,
            'utf8'
          ),
          salt,
        ])
      )
      .digest();
    const maskedSeed = Buffer.allocUnsafe(10);
    for (let i = 0; i < 10; i++) {
      maskedSeed[i] = bundleSeed[i] ^ openWrapKey[i];
    }
    openMask = maskedSeed.toString('base64');
  }

  const envelope: EncryptedEnvelopeV3 = {
    v: 3,
    mode,
    bundleId: input.bundleId,
    username: input.username,
    fullName: input.fullName,
    issuedAtSec,
    expiresAtSec,
    durationDays: input.durationDays,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    mac,
    ct: ciphertext.toString('base64'),
    appLogo: input.appLogoDataUrl,
    pptLogo: input.pptLogoDataUrl,
    ...(trial ? { trial } : {}),
    ...(openMask ? { openMask } : {}),
  };

  const envelopeJson = escapeJsonForScriptTag(JSON.stringify(envelope));
  const safeName = escapeHtmlAttr(input.fullName);
  const safeUser = escapeHtmlAttr(input.username);
  const titleBadge = trial
    ? `تحدي الفصل (نسخة تجريبية) — ${safeName}`
    : `تحدي الفصل (نسخة أوفلاين مؤمنة) — ${safeName}`;

  return `<!doctype html>
<html lang="ar" dir="rtl" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${titleBadge}</title>
  <style id="offline-lock-style">
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100vh;
      font-size: 16px;
      font-family: "Noto Sans Arabic Variable", "Noto Sans Arabic", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #07020c;
      color: #f9f8fc;
    }
    #offline-lock-shell {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background:
        radial-gradient(ellipse 65% 50% at 50% 0%, rgba(0, 255, 135, 0.16) 0%, transparent 70%),
        radial-gradient(ellipse 60% 45% at 50% 100%, rgba(255, 40, 130, 0.14) 0%, transparent 72%),
        linear-gradient(180deg, #16011e 0%, #07020c 100%);
    }
    .lock-card {
      width: 100%;
      max-width: 490px;
      background: #13051e;
      border: 1.5px solid rgba(255, 255, 255, 0.16);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.78);
    }
    .lock-top-stripe {
      height: 5px;
      background: linear-gradient(90deg, #00ff87, #05f0ff, #7a1e85, #ff2882, #00ff87);
      background-size: 220% 100%;
      animation: lockStripeShift 7s ease-in-out infinite;
    }
    @keyframes lockStripeShift {
      0% { background-position: 0% 50%; }
      50% { background-position: 100% 50%; }
      100% { background-position: 0% 50%; }
    }
    .lock-body {
      padding: 26px 24px;
    }
    .logo-plate {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px 8px;
      margin: 0 auto 14px;
      max-width: 100%;
    }
    .logo-plate img {
      height: 52px;
      width: auto;
      max-width: 260px;
      object-fit: contain;
      display: block;
      filter: invert(1) hue-rotate(180deg) contrast(1.06) drop-shadow(0 2px 12px rgba(0, 255, 135, 0.28));
    }
    .title {
      font-size: 22px;
      font-weight: 900;
      margin: 0 0 6px;
      text-align: center;
    }
    .subtitle {
      font-size: 13px;
      color: #cabed8;
      margin: 0 0 16px;
      text-align: center;
      line-height: 1.6;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 10px;
      padding: 12px;
      margin-bottom: 16px;
      font-size: 12px;
    }
    .meta-label { color: #8f80a1; font-weight: 700; display: block; margin-bottom: 2px; }
    .meta-val { color: #ffffff; font-weight: 800; word-break: break-word; }
    .meta-val.accent { color: #00ff87; }
    .device-box {
      background: #0a0210;
      border: 1.5px solid rgba(0, 255, 135, 0.35);
      border-radius: 12px;
      padding: 12px;
      margin-bottom: 16px;
    }
    .device-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .device-lbl {
      font-size: 12px;
      font-weight: 800;
      color: #00ff87;
    }
    .copy-btn {
      background: rgba(0, 255, 135, 0.15);
      border: 1px solid rgba(0, 255, 135, 0.45);
      color: #00ff87;
      border-radius: 8px;
      padding: 5px 12px;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }
    .device-code {
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      font-size: 18px;
      font-weight: 900;
      letter-spacing: 0.08em;
      color: #ffffff;
      direction: ltr;
      text-align: center;
      background: rgba(255, 255, 255, 0.05);
      border-radius: 8px;
      padding: 11px 12px;
      user-select: all;
    }
    .device-hint {
      margin-top: 8px;
      font-size: 11px;
      color: #cabed8;
      line-height: 1.5;
    }
    .field-label {
      display: block;
      font-size: 13px;
      font-weight: 800;
      margin-bottom: 6px;
      color: #cabed8;
    }
    .pw-input {
      width: 100%;
      height: 46px;
      padding: 0 12px;
      border-radius: 10px;
      border: 1.5px solid rgba(255, 255, 255, 0.18);
      background: #0a0210;
      color: #ffffff;
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      direction: ltr;
      text-align: center;
      outline: none;
    }
    .pw-input:focus { border-color: #00ff87; }
    .unlock-btn {
      width: 100%;
      height: 46px;
      margin-top: 14px;
      border: none;
      border-radius: 10px;
      background: #00ff87;
      color: #14061f;
      font-size: 15px;
      font-weight: 900;
      cursor: pointer;
    }
    .unlock-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .err-box {
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: rgba(255, 40, 130, 0.16);
      border: 1px solid rgba(255, 40, 130, 0.45);
      color: #ff79b0;
      font-size: 13px;
      font-weight: 700;
      display: none;
    }
    .expired-box {
      padding: 16px;
      border-radius: 12px;
      background: rgba(255, 40, 130, 0.14);
      border: 1.5px solid #ff2882;
      color: #ffffff;
      text-align: center;
      font-size: 14px;
      font-weight: 800;
      line-height: 1.7;
    }
    .ppt-foot {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      color: #cabed8;
    }
    .ppt-brand { display: flex; align-items: center; gap: 8px; font-weight: 800; color: #fff; }
    .ppt-brand img {
      height: 22px;
      width: auto;
      filter: invert(1) hue-rotate(180deg) contrast(1.06);
    }
    .lang-btn {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #ffffff;
      border-radius: 6px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div id="root"></div>
  <div id="offline-lock-shell">
    <div class="lock-card">
      <div class="lock-top-stripe"></div>
      <div class="lock-body">
        <div style="text-align:center">
          <div class="logo-plate">
            <img id="lock-app-logo" alt="PPT Class Arena" />
          </div>
        </div>
        <h1 class="title" id="t-title">تفعيل النسخة الأوفلاين المؤمنة</h1>
        <p class="subtitle" id="t-sub">هذا الملف مربوط بجهازك فقط ولا يمكن تشغيله على أي جهاز آخر</p>

        <div class="meta-grid">
          <div>
            <span class="meta-label" id="t-teacher-lbl">المعلم</span>
            <span class="meta-val">${safeName}</span>
          </div>
          <div>
            <span class="meta-label" id="t-user-lbl">اسم المستخدم</span>
            <span class="meta-val" dir="ltr">${safeUser}</span>
          </div>
          <div>
            <span class="meta-label" id="t-exp-lbl">تاريخ الانتهاء</span>
            <span class="meta-val accent" id="t-exp-val" dir="ltr"></span>
          </div>
          <div>
            <span class="meta-label" id="t-status-lbl">الحالة</span>
            <span class="meta-val accent" id="t-status-val"></span>
          </div>
        </div>

        <div id="expired-panel" class="expired-box" style="display:none"></div>

        <div id="trial-limits-box" class="device-box" style="display:none;border-color:rgba(255,200,0,0.45)">
          <div class="device-head">
            <span class="device-lbl" id="t-trial-lbl" style="color:#ffd166">قيود النسخة التجريبية</span>
          </div>
          <div id="t-trial-desc" style="font-size:12px;color:#e4d9f2;line-height:1.7;font-weight:700"></div>
        </div>

        <div id="open-trial-panel" style="display:none">
          <button id="open-trial-btn" class="unlock-btn" type="button">بدء التجربة المجانية الآن</button>
          <div id="trial-err-box" class="err-box"></div>
        </div>

        <div id="activation-panel">
          <div class="device-box">
            <div class="device-head">
              <span class="device-lbl" id="t-dev-lbl">كود الجهاز الخاص بك</span>
              <button type="button" class="copy-btn" id="copy-dev-btn">نسخ الكود</button>
            </div>
            <div class="device-code" id="device-code-val">...</div>
            <div class="device-hint" id="t-dev-hint">
              أرسل هذا الرمز القصير إلى الإدارة لاستلام مفتاح التفعيل الخاص بجهازك.
            </div>
          </div>

          <form id="unlock-form">
            <label class="field-label" for="offline-act-key" id="t-pw-lbl">مفتاح التفعيل</label>
            <input id="offline-act-key" class="pw-input" type="text" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" required />
            <button id="unlock-btn" class="unlock-btn" type="submit">تفعيل وفتح البرنامج</button>
            <div id="err-box" class="err-box"></div>
          </form>
        </div>

        <div class="ppt-foot">
          <div class="ppt-brand">
            <img id="lock-ppt-logo" alt="PPT" />
            <span>PPT · 01021322693</span>
          </div>
          <button type="button" id="lang-toggle" class="lang-btn">EN</button>
        </div>
      </div>
    </div>
  </div>

  <script id="ppt-encrypted-envelope" type="application/json">${envelopeJson}</script>
  <script>
    (function () {
      var envEl = document.getElementById('ppt-encrypted-envelope');
      var env = JSON.parse(envEl.textContent || '{}');
      var issuedAtMs = (env.issuedAtSec || 0) * 1000;
      var expiresAtMs = (env.expiresAtSec || 0) * 1000;
      var clockKey = 'ppt_offline_wm_' + env.bundleId;
      var savedActKey = 'ppt_offline_act_v3_' + env.bundleId;
      var savedOpenTrialKey = 'ppt_offline_trial_started_' + env.bundleId;
      var ALPH = '${CROCKFORD_ALPHABET}';
      var lang = 'ar';

      function getTrialTag() {
        var tr = env.trial;
        if (!tr || !tr.isTrial) return '';
        return 'T:' + tr.maxClasses + ':' + tr.maxStudents + ':' + (tr.disableBackupExport ? 1 : 0);
      }

      function setLogo(id, src) {
        var img = document.getElementById(id);
        if (img && src) img.src = src;
        else if (img) img.style.display = 'none';
      }
      setLogo('lock-app-logo', env.appLogo);
      setLogo('lock-ppt-logo', env.pptLogo);

      function b64ToBytes(b64) {
        var bin = atob(b64);
        var out = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
      }

      function hexToBytes(hex) {
        var out = new Uint8Array(hex.length / 2);
        for (var i = 0; i < out.length; i++) {
          out[i] = parseInt(hex.substr(i * 2, 2), 16);
        }
        return out;
      }

      function uint32BEBytes(n) {
        var out = new Uint8Array(4);
        new DataView(out.buffer).setUint32(0, n >>> 0, false);
        return out;
      }

      function strToBytes(str) {
        if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
        var utf8 = unescape(encodeURIComponent(str));
        var out = new Uint8Array(utf8.length);
        for (var i = 0; i < utf8.length; i++) out[i] = utf8.charCodeAt(i);
        return out;
      }

      function bytesToStr(bytes) {
        if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
        var s = '';
        for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
        return decodeURIComponent(escape(s));
      }

      function concatBytes(arrs) {
        var len = 0;
        for (var i = 0; i < arrs.length; i++) len += arrs[i].length;
        var out = new Uint8Array(len);
        var off = 0;
        for (var j = 0; j < arrs.length; j++) {
          out.set(arrs[j], off);
          off += arrs[j].length;
        }
        return out;
      }

      function constTimeEqual(a, b) {
        if (a.length !== b.length) return false;
        var diff = 0;
        for (var i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
        return diff === 0;
      }

      function normalizeCode(raw) {
        return String(raw || '')
          .trim()
          .toUpperCase()
          .replace(/[^0-9A-Z]/g, '')
          .replace(/O/g, '0')
          .replace(/[IL]/g, '1');
      }

      function formatGrouped(clean) {
        var parts = [];
        for (var i = 0; i < clean.length; i += 4) parts.push(clean.slice(i, i + 4));
        return parts.join('-');
      }

      function encodeBase32Crockford(bytes) {
        var out = '';
        var buffer = 0;
        var bitsLeft = 0;
        for (var i = 0; i < bytes.length; i++) {
          buffer = (buffer << 8) | bytes[i];
          bitsLeft += 8;
          while (bitsLeft >= 5) {
            bitsLeft -= 5;
            out += ALPH[(buffer >>> bitsLeft) & 31];
          }
        }
        if (bitsLeft > 0) {
          out += ALPH[(buffer << (5 - bitsLeft)) & 31];
        }
        return out;
      }

      function decodeBase32Crockford(raw, expectedByteLen) {
        var clean = normalizeCode(raw);
        var expectedChars = Math.ceil((expectedByteLen * 8) / 5);
        if (clean.length !== expectedChars) return null;
        var out = new Uint8Array(expectedByteLen);
        var buffer = 0;
        var bitsLeft = 0;
        var idx = 0;
        for (var i = 0; i < clean.length; i++) {
          var v = ALPH.indexOf(clean.charAt(i));
          if (v < 0) return null;
          buffer = (buffer << 5) | v;
          bitsLeft += 5;
          if (bitsLeft >= 8) {
            bitsLeft -= 8;
            if (idx < expectedByteLen) out[idx++] = (buffer >>> bitsLeft) & 0xff;
          }
        }
        if (idx !== expectedByteLen) return null;
        if (bitsLeft > 0 && (buffer & ((1 << bitsLeft) - 1)) !== 0) return null;
        return out;
      }

      var K256 = new Uint32Array([
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
      ]);
      function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
      function sha256(msg) {
        var h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
        var bitLen = msg.length * 8;
        var paddedLen = ((msg.length + 9 + 63) >> 6) << 6;
        var buf = new Uint8Array(paddedLen);
        buf.set(msg);
        buf[msg.length] = 0x80;
        var dv = new DataView(buf.buffer);
        dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
        dv.setUint32(paddedLen - 4, bitLen >>> 0, false);
        var w = new Uint32Array(64);
        for (var i = 0; i < paddedLen; i += 64) {
          for (var t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4, false);
          for (var t2 = 16; t2 < 64; t2++) {
            var s0 = rotr(w[t2-15],7)^rotr(w[t2-15],18)^(w[t2-15]>>>3);
            var s1 = rotr(w[t2-2],17)^rotr(w[t2-2],19)^(w[t2-2]>>>10);
            w[t2] = (w[t2-16] + s0 + w[t2-7] + s1) >>> 0;
          }
          var a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
          for (var j = 0; j < 64; j++) {
            var S1 = rotr(e,6)^rotr(e,11)^rotr(e,25);
            var ch = (e&f)^((~e)&g);
            var t1 = (h + S1 + ch + K256[j] + w[j]) >>> 0;
            var S0 = rotr(a,2)^rotr(a,13)^rotr(a,22);
            var maj = (a&b)^(a&c)^(b&c);
            var t2v = (S0 + maj) >>> 0;
            h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2v)>>>0;
          }
          h0=(h0+a)>>>0; h1=(h1+b)>>>0; h2=(h2+c)>>>0; h3=(h3+d)>>>0;
          h4=(h4+e)>>>0; h5=(h5+f)>>>0; h6=(h6+g)>>>0; h7=(h7+h)>>>0;
        }
        var out = new Uint8Array(32);
        var odv = new DataView(out.buffer);
        odv.setUint32(0,h0); odv.setUint32(4,h1); odv.setUint32(8,h2); odv.setUint32(12,h3);
        odv.setUint32(16,h4); odv.setUint32(20,h5); odv.setUint32(24,h6); odv.setUint32(28,h7);
        return out;
      }
      function hmacSha256(key, data) {
        var k = key.length > 64 ? sha256(key) : key;
        var ipad = new Uint8Array(64), opad = new Uint8Array(64);
        for (var i = 0; i < 64; i++) {
          var b = i < k.length ? k[i] : 0;
          ipad[i] = b ^ 0x36;
          opad[i] = b ^ 0x5c;
        }
        return sha256(concatBytes([opad, sha256(concatBytes([ipad, data]))]));
      }
      function pbkdf2Js(pwBytes, salt, iters, dkLen) {
        var blocks = Math.ceil(dkLen / 32);
        var out = new Uint8Array(blocks * 32);
        for (var b = 1; b <= blocks; b++) {
          var blockSalt = new Uint8Array(salt.length + 4);
          blockSalt.set(salt);
          new DataView(blockSalt.buffer).setUint32(salt.length, b, false);
          var u = hmacSha256(pwBytes, blockSalt);
          var t = new Uint8Array(u);
          for (var iter = 1; iter < iters; iter++) {
            u = hmacSha256(pwBytes, u);
            for (var x = 0; x < 32; x++) t[x] ^= u[x];
          }
          out.set(t, (b - 1) * 32);
        }
        return out.subarray(0, dkLen);
      }
      var SBOX = new Uint8Array([
        0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
        0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
        0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
        0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
        0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
        0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
        0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
        0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
        0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
        0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
        0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
        0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
        0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
        0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
        0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
        0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16
      ]);
      var RCON = [0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80];
      function xtime(a) { return ((a << 1) ^ ((a & 0x80) ? 0x1b : 0)) & 0xff; }
      function aesExpandKey256(key) {
        var rk = new Uint8Array(240);
        rk.set(key);
        var bytes = 32, rconIdx = 0;
        var tmp = new Uint8Array(4);
        while (bytes < 240) {
          tmp.set(rk.subarray(bytes - 4, bytes));
          if (bytes % 32 === 0) {
            var t0 = tmp[0];
            tmp[0] = SBOX[tmp[1]] ^ RCON[rconIdx++]; tmp[1] = SBOX[tmp[2]];
            tmp[2] = SBOX[tmp[3]]; tmp[3] = SBOX[t0];
          } else if (bytes % 32 === 16) {
            for (var k = 0; k < 4; k++) tmp[k] = SBOX[tmp[k]];
          }
          for (var m = 0; m < 4; m++) {
            rk[bytes] = rk[bytes - 32] ^ tmp[m];
            bytes++;
          }
        }
        return rk;
      }
      function aesEncryptBlock(block, rk) {
        var s = new Uint8Array(block);
        for (var i = 0; i < 16; i++) s[i] ^= rk[i];
        for (var r = 1; r <= 14; r++) {
          for (var j = 0; j < 16; j++) s[j] = SBOX[s[j]];
          var t = s[1]; s[1]=s[5]; s[5]=s[9]; s[9]=s[13]; s[13]=t;
          t=s[2]; s[2]=s[10]; s[10]=t; t=s[6]; s[6]=s[14]; s[14]=t;
          t=s[15]; s[15]=s[11]; s[11]=s[7]; s[7]=s[3]; s[3]=t;
          if (r < 14) {
            for (var c = 0; c < 16; c += 4) {
              var s0=s[c], s1=s[c+1], s2=s[c+2], s3=s[c+3];
              var x = s0^s1^s2^s3;
              s[c] ^= x ^ xtime(s0^s1);
              s[c+1] ^= x ^ xtime(s1^s2);
              s[c+2] ^= x ^ xtime(s2^s3);
              s[c+3] ^= x ^ xtime(s3^s0);
            }
          }
          var off = r * 16;
          for (var n = 0; n < 16; n++) s[n] ^= rk[off + n];
        }
        return s;
      }
      function aesCtrDecryptJs(ct, key, iv) {
        var rk = aesExpandKey256(key);
        var ctr = new Uint8Array(iv);
        var out = new Uint8Array(ct.length);
        for (var off = 0; off < ct.length; off += 16) {
          var ks = aesEncryptBlock(ctr, rk);
          var end = Math.min(16, ct.length - off);
          for (var i = 0; i < end; i++) out[off + i] = ct[off + i] ^ ks[i];
          for (var b = 15; b >= 0; b--) {
            ctr[b] = (ctr[b] + 1) & 0xff;
            if (ctr[b] !== 0) break;
          }
        }
        return out;
      }

      // Deterministic hardware + GPU + Canvas fingerprint (identical inside offlineIntegrity.ts)
      function computeDeviceTagBytes() {
        var parts = [];
        try {
          parts.push(navigator.userAgent || '');
          parts.push(navigator.platform || '');
          parts.push(String(navigator.hardwareConcurrency || 0));
          parts.push(String(navigator.deviceMemory || 0));
          parts.push(screen.width + 'x' + screen.height + 'x' + screen.colorDepth);
          parts.push(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
          parts.push(navigator.language || '');
        } catch (e) {}

        try {
          var c = document.createElement('canvas');
          c.width = 240;
          c.height = 60;
          var ctx = c.getContext('2d');
          if (ctx) {
            ctx.textBaseline = 'top';
            ctx.font = '14px Arial';
            ctx.fillStyle = '#00ff87';
            ctx.fillRect(10, 8, 80, 22);
            ctx.fillStyle = '#37003c';
            ctx.fillText('PPT-ClassArena-FP-V3', 14, 12);
            parts.push(c.toDataURL());
          }
          var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
          if (gl) {
            var dbg = gl.getExtension('WEBGL_debug_renderer_info');
            if (dbg) {
              parts.push(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || '');
              parts.push(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
            }
          }
        } catch (e) {}

        try {
          if (window.__PPT_EXE_HWID__) {
            parts.push(String(window.__PPT_EXE_HWID__));
          }
        } catch (e) {}

        var digest = sha256(strToBytes('PPT-DEV-V3|' + parts.join('|')));
        return digest.subarray(0, 5);
      }

      var deviceTagBytes = computeDeviceTagBytes();

      function buildDeviceRequestCode() {
        var bundleBytes = hexToBytes(env.bundleId);
        var buf = new Uint8Array(10);
        buf.set(bundleBytes, 0);
        buf.set(deviceTagBytes, 4);
        buf[9] = sha256(buf.subarray(0, 9))[0];
        return formatGrouped(encodeBase32Crockford(buf));
      }

      var requestCode = buildDeviceRequestCode();

      async function decryptWithBundleSeed(bundleSeed) {
        var salt = b64ToBytes(env.salt);
        var iv = b64ToBytes(env.iv);
        var ct = b64ToBytes(env.ct);
        var macExpected = b64ToBytes(env.mac);
        var trialTag = getTrialTag();
        var aadSuffix = trialTag ? (trialTag + '|') : '';

        var payloadKeys = pbkdf2Js(bundleSeed, salt, ${PAYLOAD_PBKDF2_ITERATIONS}, 64);
        var encKey = payloadKeys.subarray(0, 32);
        var macKey = payloadKeys.subarray(32, 64);

        var aad = strToBytes('PPT-CLASS-ARENA-V3|' + env.bundleId + '|' + env.username + '|' + env.issuedAtSec + '|' + env.expiresAtSec + '|' + aadSuffix);
        var macInput = concatBytes([aad, salt, iv, ct]);

        if (window.crypto && window.crypto.subtle) {
          try {
            var hmacKey = await window.crypto.subtle.importKey(
              'raw', macKey, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
            );
            var ok = await window.crypto.subtle.verify('HMAC', hmacKey, macExpected, macInput);
            if (!ok) return null;
            var aesKey = await window.crypto.subtle.importKey('raw', encKey, { name: 'AES-CTR' }, false, ['decrypt']);
            var plainBuf = await window.crypto.subtle.decrypt(
              { name: 'AES-CTR', counter: iv, length: 128 },
              aesKey,
              ct
            );
            return JSON.parse(bytesToStr(new Uint8Array(plainBuf)));
          } catch (e) {}
        }

        var actualMac = hmacSha256(macKey, macInput);
        if (!constTimeEqual(actualMac, macExpected)) return null;
        var plainJs = aesCtrDecryptJs(ct, encKey, iv);
        return JSON.parse(bytesToStr(plainJs));
      }

      async function decryptWithActivationKey(rawActKey) {
        var packed = decodeBase32Crockford(rawActKey, 12);
        if (!packed) return null;

        var bundleIdBytes = hexToBytes(env.bundleId);
        var wrapSalt = concatBytes([
          strToBytes('PPT-WRAP-V3|'),
          bundleIdBytes,
          uint32BEBytes(env.issuedAtSec),
          uint32BEBytes(env.expiresAtSec)
        ]);
        var wrapKey = pbkdf2Js(deviceTagBytes, wrapSalt, ${WRAP_PBKDF2_ITERATIONS}, 32);
        var wrapMask = hmacSha256(wrapKey, strToBytes('MASK-V3')).subarray(0, 12);

        var plainToken = new Uint8Array(12);
        for (var i = 0; i < 12; i++) plainToken[i] = packed[i] ^ wrapMask[i];

        var bundleSeed = plainToken.subarray(0, 10);
        var quickTagExpected = plainToken.subarray(10, 12);
        var actualQuickTag = hmacSha256(
          wrapKey,
          concatBytes([bundleIdBytes, deviceTagBytes, bundleSeed])
        ).subarray(0, 2);
        if (!constTimeEqual(actualQuickTag, quickTagExpected)) return null;

        return decryptWithBundleSeed(bundleSeed);
      }

      async function decryptOpenTrial() {
        if (env.mode !== 'trial-open' || !env.openMask || !env.trial || !env.trial.isTrial) {
          return null;
        }
        var openMasked = b64ToBytes(env.openMask);
        if (openMasked.length !== 10) return null;
        var salt = b64ToBytes(env.salt);
        var trialTag = getTrialTag();
        var openWrapKey = sha256(
          concatBytes([
            strToBytes('PPT-OPEN-TRIAL-V3|' + env.bundleId + '|' + env.issuedAtSec + '|' + env.expiresAtSec + '|' + trialTag + '|'),
            salt
          ])
        );
        var bundleSeed = new Uint8Array(10);
        for (var i = 0; i < 10; i++) bundleSeed[i] = openMasked[i] ^ openWrapKey[i];
        return decryptWithBundleSeed(bundleSeed);
      }

      function checkLicenseValidity() {
        var now = Date.now();
        if (now < issuedAtMs - 120000) return 'clock';
        if (now > expiresAtMs) return 'expired';
        try {
          var prev = Number(localStorage.getItem(clockKey) || '0');
          if (prev > 0 && now + 120000 < prev) return 'clock';
          localStorage.setItem(clockKey, String(Math.max(prev, now)));
        } catch (e) {}
        return 'ok';
      }

      function formatDate(ms) {
        try {
          return new Date(ms).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
          });
        } catch (e) {
          return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
        }
      }

      function renderStrings() {
        var ar = lang === 'ar';
        var isOpenTrial = env.mode === 'trial-open';
        var isTrial = Boolean(env.trial && env.trial.isTrial);
        document.documentElement.lang = lang;
        document.documentElement.dir = ar ? 'rtl' : 'ltr';
        document.getElementById('t-title').textContent = isOpenTrial
          ? (ar ? 'نسخة تجريبية مجانية — تحدي الفصل' : 'Free Trial Edition — Class Arena')
          : isTrial
          ? (ar ? 'تفعيل النسخة التجريبية المقيدة' : 'Activate Restricted Trial Edition')
          : (ar ? 'تفعيل النسخة الأوفلاين المؤمنة' : 'Device-Locked Offline Edition');
        document.getElementById('t-sub').textContent = isOpenTrial
          ? (ar
              ? 'نسخة تقييمية مشفرة ومقيدة لاختبار البرنامج قبل شراء النسخة الكاملة'
              : 'Encrypted evaluation build to preview core features before upgrading')
          : (ar
              ? 'هذا الملف مربوط بجهازك فقط ولا يمكن تشغيله على أي جهاز آخر'
              : 'This offline file is bound to this device only and will not unlock elsewhere');
        document.getElementById('t-teacher-lbl').textContent = ar ? 'المعلم' : 'Teacher';
        document.getElementById('t-user-lbl').textContent = ar ? 'اسم المستخدم' : 'Username';
        document.getElementById('t-exp-lbl').textContent = ar ? 'تاريخ الانتهاء' : 'Expires On';
        document.getElementById('t-status-lbl').textContent = ar ? 'الحالة' : 'Status';
        document.getElementById('t-dev-lbl').textContent = ar ? 'كود الجهاز الخاص بك' : 'Your Device Code';
        document.getElementById('copy-dev-btn').textContent = ar ? 'نسخ الكود' : 'Copy Code';
        document.getElementById('t-dev-hint').textContent = ar
          ? 'أرسل هذا الرمز القصير إلى الإدارة لاستلام مفتاح التفعيل الخاص بجهازك.'
          : 'Send this short code to Administration to receive an activation key for this device.';
        document.getElementById('t-pw-lbl').textContent = ar ? 'مفتاح التفعيل' : 'Activation Key';
        document.getElementById('unlock-btn').textContent = ar ? 'تفعيل وفتح البرنامج' : 'Activate & Launch';
        document.getElementById('open-trial-btn').textContent = ar ? 'بدء التجربة المجانية الآن' : 'Start Free Trial Now';
        document.getElementById('lang-toggle').textContent = ar ? 'EN' : 'عربي';
        document.getElementById('t-exp-val').textContent = formatDate(expiresAtMs);
        document.getElementById('device-code-val').textContent = requestCode;

        var trialBox = document.getElementById('trial-limits-box');
        if (isTrial && env.trial) {
          trialBox.style.display = 'block';
          document.getElementById('t-trial-lbl').textContent = ar ? 'قيود النسخة التجريبية' : 'Trial Edition Limits';
          document.getElementById('t-trial-desc').textContent = ar
            ? ('الحد الأقصى: ' + env.trial.maxClasses + ' فصل · ' + env.trial.maxStudents + ' طلاب في الفصل' + (env.trial.disableBackupExport ? ' · تصدير/استيراد JSON مغلق في النسخة التجريبية' : ''))
            : ('Limits: max ' + env.trial.maxClasses + ' class(es) · ' + env.trial.maxStudents + ' students/class' + (env.trial.disableBackupExport ? ' · JSON backup export locked' : ''));
        } else {
          trialBox.style.display = 'none';
        }

        var st = checkLicenseValidity();
        var expPanel = document.getElementById('expired-panel');
        var actPanel = document.getElementById('activation-panel');
        var openTrialPanel = document.getElementById('open-trial-panel');
        var statusVal = document.getElementById('t-status-val');

        if (st === 'expired') {
          statusVal.textContent = ar ? 'منتهي الصلاحية' : 'Expired';
          statusVal.style.color = '#ff2882';
          actPanel.style.display = 'none';
          openTrialPanel.style.display = 'none';
          expPanel.style.display = 'block';
          expPanel.textContent = ar
            ? 'انتهت مدة صلاحية هذه النسخة. تواصل مع إدارة PPT على واتساب 01021322693 للحصول على النسخة الكاملة.'
            : 'This license has expired. Contact PPT Administration on WhatsApp 01021322693 for the full edition.';
        } else if (st === 'clock') {
          statusVal.textContent = ar ? 'تاريخ الجهاز غير صالح' : 'Invalid Clock';
          statusVal.style.color = '#ff2882';
          actPanel.style.display = 'none';
          openTrialPanel.style.display = 'none';
          expPanel.style.display = 'block';
          expPanel.textContent = ar
            ? 'تم اكتشاف رجوع غير مسموح في ساعة الجهاز. اضبط التاريخ والوقت الصحيحين ثم أعد فتح الملف.'
            : 'System clock rollback detected. Restore the accurate date/time and reload this file.';
        } else {
          var daysRem = Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 86400000));
          statusVal.textContent = ar ? ('مفعّل (' + daysRem + ' يوم)') : ('Active (' + daysRem + 'd left)');
          statusVal.style.color = '#00ff87';
          actPanel.style.display = isOpenTrial ? 'none' : 'block';
          openTrialPanel.style.display = isOpenTrial ? 'block' : 'none';
          expPanel.style.display = 'none';
        }
      }

      // Block context-menu (except inputs) & View Source / Save / DevTools shortcuts immediately
      document.addEventListener('contextmenu', function (ev) {
        var t = ev.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
        ev.preventDefault();
      }, true);
      document.addEventListener('keydown', function (ev) {
        var k = String(ev.key || '').toUpperCase();
        var mod = ev.ctrlKey || ev.metaKey;
        if (k === 'F12' || (mod && ev.shiftKey && (k === 'I' || k === 'J' || k === 'C' || k === 'K')) || (mod && ev.altKey && (k === 'I' || k === 'J' || k === 'C')) || (mod && (k === 'U' || k === 'S'))) {
          ev.preventDefault();
          ev.stopPropagation();
        }
      }, true);

      function launchDecryptedPayload(payload, cleanActKey) {
        window.__PPT_OFFLINE_PASS__ = {
          license: payload.license,
          actKey: cleanActKey
        };
        var styleEl = document.createElement('style');
        styleEl.textContent = payload.appCss || '';
        document.head.appendChild(styleEl);
        payload.appCss = '';

        var lockStyle = document.getElementById('offline-lock-style');
        if (lockStyle && lockStyle.parentNode) lockStyle.parentNode.removeChild(lockStyle);

        var lockShell = document.getElementById('offline-lock-shell');
        if (lockShell && lockShell.parentNode) lockShell.parentNode.removeChild(lockShell);

        var code = payload.appJs;
        payload.appJs = '';
        try {
          // Execute in isolated function scope so zero plaintext <script> ever sits in the DOM
          (new Function(code))();
        } finally {
          code = '';
        }
      }

      document.getElementById('lang-toggle').addEventListener('click', function () {
        lang = lang === 'ar' ? 'en' : 'ar';
        renderStrings();
      });

      document.getElementById('copy-dev-btn').addEventListener('click', function () {
        var btn = document.getElementById('copy-dev-btn');
        var markCopied = function () {
          btn.textContent = lang === 'ar' ? 'تم النسخ!' : 'Copied!';
          setTimeout(function () {
            btn.textContent = lang === 'ar' ? 'نسخ الكود' : 'Copy Code';
          }, 2000);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(requestCode).then(markCopied).catch(fallbackCopy);
        } else {
          fallbackCopy();
        }
        function fallbackCopy() {
          try {
            var ta = document.createElement('textarea');
            ta.value = requestCode;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            markCopied();
          } catch (e) {}
        }
      });

      document.getElementById('open-trial-btn').addEventListener('click', async function () {
        var st = checkLicenseValidity();
        if (st !== 'ok') {
          renderStrings();
          return;
        }
        var btn = document.getElementById('open-trial-btn');
        var errBox = document.getElementById('trial-err-box');
        errBox.style.display = 'none';
        btn.disabled = true;
        btn.textContent = lang === 'ar' ? 'جاري تشغيل النسخة التجريبية...' : 'Launching Free Trial...';

        try {
          var payload = await decryptOpenTrial();
          if (!payload || !payload.appJs || !payload.license || Date.now() > payload.license.expiresAt) {
            errBox.textContent = lang === 'ar'
              ? 'تعذر فتح النسخة التجريبية أو انتهت صلاحيتها.'
              : 'Unable to open trial or license expired.';
            errBox.style.display = 'block';
            btn.disabled = false;
            btn.textContent = lang === 'ar' ? 'بدء التجربة المجانية الآن' : 'Start Free Trial Now';
            return;
          }
          try {
            localStorage.setItem(savedOpenTrialKey, '1');
          } catch (e) {}
          launchDecryptedPayload(payload, 'TRIAL-OPEN');
        } catch (err) {
          errBox.textContent = lang === 'ar' ? 'تعذر فك التشفير.' : 'Decryption failed.';
          errBox.style.display = 'block';
          btn.disabled = false;
          btn.textContent = lang === 'ar' ? 'بدء التجربة المجانية الآن' : 'Start Free Trial Now';
        }
      });

      document.getElementById('unlock-form').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        var st = checkLicenseValidity();
        if (st !== 'ok') {
          renderStrings();
          return;
        }
        var keyInput = document.getElementById('offline-act-key');
        var btn = document.getElementById('unlock-btn');
        var errBox = document.getElementById('err-box');
        errBox.style.display = 'none';
        btn.disabled = true;
        btn.textContent = lang === 'ar' ? 'جاري التحقق وفك التشفير...' : 'Verifying & Decrypting...';

        try {
          var cleanActKey = formatGrouped(normalizeCode(keyInput.value || ''));
          var payload = await decryptWithActivationKey(cleanActKey);
          if (!payload || !payload.appJs || !payload.license) {
            errBox.textContent = lang === 'ar'
              ? 'مفتاح التفعيل غير صحيح أو غير مخصص لهذا الجهاز.'
              : 'Invalid activation key or not bound to this device.';
            errBox.style.display = 'block';
            btn.disabled = false;
            btn.textContent = lang === 'ar' ? 'تفعيل وفتح البرنامج' : 'Activate & Launch';
            return;
          }
          if (Date.now() > payload.license.expiresAt) {
            renderStrings();
            return;
          }
          try {
            localStorage.setItem(savedActKey, cleanActKey);
          } catch (e) {}
          launchDecryptedPayload(payload, cleanActKey);
        } catch (err) {
          errBox.textContent = lang === 'ar'
            ? 'تعذر فك تشفير الملف.'
            : 'Unable to decrypt offline file.';
          errBox.style.display = 'block';
          btn.disabled = false;
          btn.textContent = lang === 'ar' ? 'تفعيل وفتح البرنامج' : 'Activate & Launch';
        }
      });

      renderStrings();
      (async function tryAutoUnlock() {
        if (checkLicenseValidity() !== 'ok') return;
        try {
          if (env.mode === 'trial-open') {
            if (localStorage.getItem(savedOpenTrialKey) === '1') {
              var trialPayload = await decryptOpenTrial();
              if (trialPayload && trialPayload.appJs && trialPayload.license && Date.now() <= trialPayload.license.expiresAt) {
                launchDecryptedPayload(trialPayload, 'TRIAL-OPEN');
              }
            }
            return;
          }
          var cached = localStorage.getItem(savedActKey);
          if (!cached) return;
          var cleanCached = formatGrouped(normalizeCode(cached));
          var payload = await decryptWithActivationKey(cleanCached);
          if (payload && payload.appJs && payload.license && Date.now() <= payload.license.expiresAt) {
            launchDecryptedPayload(payload, cleanCached);
          }
        } catch (e) {}
      })();
    })();
  </script>
</body>
</html>`;
}
