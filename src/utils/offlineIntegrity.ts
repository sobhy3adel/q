import { OfflineLicensePayload, TrialLimits } from '../types/auth';

const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const WRAP_PBKDF2_ITERATIONS = 5000;
const PAYLOAD_PBKDF2_ITERATIONS = 15000;

interface EnvelopeHeader {
  v: number;
  mode: 'device' | 'trial-open';
  bundleId: string;
  username: string;
  issuedAtSec: number;
  expiresAtSec: number;
  salt: string;
  iv: string;
  mac: string;
  ct: string;
  trial?: TrialLimits;
  openMask?: string;
}

export function buildTrialAadTag(trial?: TrialLimits): string {
  if (!trial || !trial.isTrial) return '';
  return `T:${trial.maxClasses}:${trial.maxStudents}:${trial.disableBackupExport ? 1 : 0}`;
}

const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function concatBytes(arrs: Uint8Array[]): Uint8Array {
  let len = 0;
  for (let i = 0; i < arrs.length; i++) len += arrs[i].length;
  const out = new Uint8Array(len);
  let off = 0;
  for (let i = 0; i < arrs.length; i++) {
    out.set(arrs[i], off);
    off += arrs[i].length;
  }
  return out;
}

function strToBytes(str: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
  const utf8 = unescape(encodeURIComponent(str));
  const out = new Uint8Array(utf8.length);
  for (let i = 0; i < utf8.length; i++) out[i] = utf8.charCodeAt(i);
  return out;
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return out;
}

function uint32BEBytes(n: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, n >>> 0, false);
  return out;
}

function constTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function sha256(msg: Uint8Array): Uint8Array {
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = msg.length * 8;
  const paddedLen = ((msg.length + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(paddedLen);
  buf.set(msg);
  buf[msg.length] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let i = 0; i < paddedLen; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4, false);
    for (let t2 = 16; t2 < 64; t2++) {
      const s0 = rotr(w[t2 - 15], 7) ^ rotr(w[t2 - 15], 18) ^ (w[t2 - 15] >>> 3);
      const s1 = rotr(w[t2 - 2], 17) ^ rotr(w[t2 - 2], 19) ^ (w[t2 - 2] >>> 10);
      w[t2] = (w[t2 - 16] + s0 + w[t2 - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K256[j] + w[j]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2v = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2v) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  odv.setUint32(0, h0);
  odv.setUint32(4, h1);
  odv.setUint32(8, h2);
  odv.setUint32(12, h3);
  odv.setUint32(16, h4);
  odv.setUint32(20, h5);
  odv.setUint32(24, h6);
  odv.setUint32(28, h7);
  return out;
}

function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const k = key.length > 64 ? sha256(key) : key;
  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const b = i < k.length ? k[i] : 0;
    ipad[i] = b ^ 0x36;
    opad[i] = b ^ 0x5c;
  }
  return sha256(concatBytes([opad, sha256(concatBytes([ipad, data]))]));
}

function pbkdf2(pwBytes: Uint8Array, salt: Uint8Array, iters: number, dkLen: number): Uint8Array {
  const blocks = Math.ceil(dkLen / 32);
  const out = new Uint8Array(blocks * 32);
  for (let b = 1; b <= blocks; b++) {
    const blockSalt = new Uint8Array(salt.length + 4);
    blockSalt.set(salt);
    new DataView(blockSalt.buffer).setUint32(salt.length, b, false);
    let u = hmacSha256(pwBytes, blockSalt);
    const t = new Uint8Array(u);
    for (let iter = 1; iter < iters; iter++) {
      u = hmacSha256(pwBytes, u);
      for (let x = 0; x < 32; x++) t[x] ^= u[x];
    }
    out.set(t, (b - 1) * 32);
  }
  return out.subarray(0, dkLen);
}

function normalizeCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

function decodeBase32Crockford(raw: string, expectedByteLen: number): Uint8Array | null {
  const clean = normalizeCode(raw);
  const expectedChars = Math.ceil((expectedByteLen * 8) / 5);
  if (clean.length !== expectedChars) return null;

  const out = new Uint8Array(expectedByteLen);
  let buffer = 0;
  let bitsLeft = 0;
  let idx = 0;

  for (let i = 0; i < clean.length; i++) {
    const v = CROCKFORD_ALPHABET.indexOf(clean.charAt(i));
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

// Identical hardware/canvas/WebGL fingerprint to server/offlineCrypto.ts
export function computeDeviceTagBytes(): Uint8Array {
  const parts: string[] = [];
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    parts.push(nav.userAgent || '');
    parts.push(nav.platform || '');
    parts.push(String(nav.hardwareConcurrency || 0));
    parts.push(String(nav.deviceMemory || 0));
    parts.push(`${screen.width}x${screen.height}x${screen.colorDepth}`);
    parts.push(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
    parts.push(nav.language || '');
  } catch {
    // ignore navigator restrictions
  }

  try {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 60;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillStyle = '#00ff87';
      ctx.fillRect(10, 8, 80, 22);
      ctx.fillStyle = '#37003c';
      ctx.fillText('PPT-ClassArena-FP-V3', 14, 12);
      parts.push(c.toDataURL());
    }
    const gl = (c.getContext('webgl') ||
      c.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        parts.push(String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || ''));
        parts.push(String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || ''));
      }
    }
  } catch {
    // ignore canvas restrictions
  }

  try {
    if (typeof window !== 'undefined' && window.__PPT_EXE_HWID__) {
      parts.push(String(window.__PPT_EXE_HWID__));
    }
  } catch {
    // ignore
  }

  const digest = sha256(strToBytes(`PPT-DEV-V3|${parts.join('|')}`));
  return digest.subarray(0, 5);
}

export function readDomEnvelope(): EnvelopeHeader | null {
  try {
    const el = document.getElementById('ppt-encrypted-envelope');
    if (!el || !el.textContent) return null;
    const parsed = JSON.parse(el.textContent) as Partial<EnvelopeHeader>;
    if (
      parsed.v !== 3 ||
      (parsed.mode !== 'device' && parsed.mode !== 'trial-open') ||
      typeof parsed.bundleId !== 'string' ||
      !/^[a-f0-9]{8}$/i.test(parsed.bundleId) ||
      typeof parsed.username !== 'string' ||
      typeof parsed.issuedAtSec !== 'number' ||
      typeof parsed.expiresAtSec !== 'number' ||
      typeof parsed.salt !== 'string' ||
      typeof parsed.iv !== 'string' ||
      typeof parsed.mac !== 'string' ||
      typeof parsed.ct !== 'string'
    ) {
      return null;
    }
    return parsed as EnvelopeHeader;
  } catch {
    return null;
  }
}

export function verifyOfflineRuntimeIntegrity(
  license: OfflineLicensePayload | undefined,
  actKey: string | undefined
): boolean {
  if (!license) return false;

  const env = readDomEnvelope();
  if (!env) return false;

  if (
    env.bundleId !== license.bundleId ||
    env.username !== license.username ||
    env.issuedAtSec * 1000 !== license.issuedAt ||
    env.expiresAtSec * 1000 !== license.expiresAt
  ) {
    return false;
  }

  const envTrialTag = buildTrialAadTag(env.trial);
  const licTrialTag = buildTrialAadTag(license.trial);
  if (envTrialTag !== licTrialTag) {
    return false;
  }
  if (env.mode === 'trial-open' && (!env.trial || !env.trial.isTrial)) {
    return false;
  }

  const now = Date.now();
  if (now > env.expiresAtSec * 1000 || now < env.issuedAtSec * 1000 - 120000) {
    return false;
  }

  try {
    const wmKey = `ppt_offline_wm_${env.bundleId}`;
    const prev = Number(localStorage.getItem(wmKey) || '0');
    if (prev > 0 && now + 120000 < prev) {
      return false;
    }
  } catch {
    // ignore storage errors
  }

  try {
    const bundleIdBytes = hexToBytes(env.bundleId);
    const salt = b64ToBytes(env.salt);
    const iv = b64ToBytes(env.iv);
    const ct = b64ToBytes(env.ct);
    const macExpected = b64ToBytes(env.mac);
    const trialTag = buildTrialAadTag(env.trial);

    let bundleSeed: Uint8Array;

    if (env.mode === 'trial-open') {
      if (!env.openMask) return false;
      const openMasked = b64ToBytes(env.openMask);
      if (openMasked.length !== 10) return false;
      const openWrapKey = sha256(
        concatBytes([
          strToBytes(`PPT-OPEN-TRIAL-V3|${env.bundleId}|${env.issuedAtSec}|${env.expiresAtSec}|${trialTag}|`),
          salt,
        ])
      );
      bundleSeed = new Uint8Array(10);
      for (let i = 0; i < 10; i++) {
        bundleSeed[i] = openMasked[i] ^ openWrapKey[i];
      }
    } else {
      if (!actKey) return false;
      const packed = decodeBase32Crockford(actKey, 12);
      if (!packed) return false;

      const deviceTagBytes = computeDeviceTagBytes();
      const wrapSalt = concatBytes([
        strToBytes('PPT-WRAP-V3|'),
        bundleIdBytes,
        uint32BEBytes(env.issuedAtSec),
        uint32BEBytes(env.expiresAtSec),
      ]);
      const wrapKey = pbkdf2(deviceTagBytes, wrapSalt, WRAP_PBKDF2_ITERATIONS, 32);
      const wrapMask = hmacSha256(wrapKey, strToBytes('MASK-V3')).subarray(0, 12);

      const plainToken = new Uint8Array(12);
      for (let i = 0; i < 12; i++) plainToken[i] = packed[i] ^ wrapMask[i];

      bundleSeed = plainToken.subarray(0, 10);
      const quickTagExpected = plainToken.subarray(10, 12);
      const actualQuickTag = hmacSha256(
        wrapKey,
        concatBytes([bundleIdBytes, deviceTagBytes, bundleSeed])
      ).subarray(0, 2);
      if (!constTimeEqual(actualQuickTag, quickTagExpected)) {
        return false;
      }
    }

    const payloadKeys = pbkdf2(bundleSeed, salt, PAYLOAD_PBKDF2_ITERATIONS, 64);
    const macKey = payloadKeys.subarray(32, 64);
    const aadSuffix = trialTag ? `${trialTag}|` : '';
    const aad = strToBytes(
      `PPT-CLASS-ARENA-V3|${env.bundleId}|${env.username}|${env.issuedAtSec}|${env.expiresAtSec}|${aadSuffix}`
    );
    const actualMac = hmacSha256(macKey, concatBytes([aad, salt, iv, ct]));
    return constTimeEqual(actualMac, macExpected);
  } catch {
    return false;
  }
}
