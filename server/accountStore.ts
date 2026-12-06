import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'auth-store.json');

export interface TrialLimitsRecord {
  isTrial: boolean;
  maxClasses: number;
  maxStudents: number;
  disableBackupExport: boolean;
}

export interface PublicTrialConfigRecord {
  enabled: boolean;
  durationHours: number;
  maxClasses: number;
  maxStudents: number;
  disableBackupExport: boolean;
}

export const DEFAULT_PUBLIC_TRIAL_CONFIG: PublicTrialConfigRecord = {
  enabled: false,
  durationHours: 72,
  maxClasses: 1,
  maxStudents: 6,
  disableBackupExport: true,
};

export interface TeacherAccountRecord {
  id: string;
  fullName: string;
  username: string;
  passwordHash: string;
  expiresAt: number;
  active: boolean;
  notes: string;
  createdAt: number;
  updatedAt: number;
  lastLoginAt: number | null;
  offlineExportsCount: number;
  lastOfflineExportAt: number | null;
  trial?: TrialLimitsRecord;
}

export interface OfflineBundleMeta {
  bundleId: string;
  username: string;
  fullName: string;
  accountId: string | null;
  issuedAt: number;
  expiresAt: number;
  issuedAtSec: number;
  expiresAtSec: number;
  licenseMode?: 'device' | 'trial-open';
  trial?: TrialLimitsRecord;
}

interface LocalAuthStore {
  adminPassHash: string | null;
  sessionSecret: string;
  teachers: TeacherAccountRecord[];
  bundles?: Record<string, OfflineBundleMeta>;
  trialConfigs?: Record<string, TrialLimitsRecord>;
  publicTrialConfig?: PublicTrialConfigRecord;
}

interface SupabaseTeacherRow {
  id: string;
  full_name: string;
  username: string;
  password_hash: string;
  expires_at: string;
  active: boolean;
  notes: string;
  offline_exports_count: number;
  last_offline_export_at: string | null;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

interface SupabaseSettingRow {
  key: string;
  value: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash) return false;
  if (
    storedHash.startsWith('$2a$') ||
    storedHash.startsWith('$2b$') ||
    storedHash.startsWith('$2y$')
  ) {
    try {
      return bcrypt.compareSync(password, storedHash);
    } catch {
      return false;
    }
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, derivedBuf);
}

function getSupabaseConfig(): { url: string; serviceKey: string } | null {
  const rawUrl = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!rawUrl || !serviceKey) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return { url: parsed.origin, serviceKey };
  } catch {
    return null;
  }
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

function mapSupabaseRow(row: SupabaseTeacherRow): TeacherAccountRecord {
  return {
    id: row.id,
    fullName: row.full_name,
    username: row.username,
    passwordHash: row.password_hash,
    expiresAt: new Date(row.expires_at).getTime(),
    active: Boolean(row.active),
    notes: row.notes || '',
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).getTime() : null,
    offlineExportsCount: Number(row.offline_exports_count || 0),
    lastOfflineExportAt: row.last_offline_export_at
      ? new Date(row.last_offline_export_at).getTime()
      : null,
  };
}

async function supabaseRequest<T>(
  restPath: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    prefer?: string;
  } = {}
): Promise<T> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('Supabase environment variables are not configured.');
  }
  const headers: Record<string, string> = {
    apikey: cfg.serviceKey,
    Authorization: `Bearer ${cfg.serviceKey}`,
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.prefer) {
    headers['Prefer'] = options.prefer;
  }

  const resp = await fetch(`${cfg.url}/rest/v1/${restPath}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Supabase error (${resp.status}): ${errText}`);
  }

  if (resp.status === 204) {
    return undefined as T;
  }
  const text = await resp.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

// ==================== LOCAL JSON FALLBACK ====================
function readLocalStore(): LocalAuthStore {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<LocalAuthStore>;
      if (parsed && typeof parsed.sessionSecret === 'string' && Array.isArray(parsed.teachers)) {
        return {
          adminPassHash: typeof parsed.adminPassHash === 'string' ? parsed.adminPassHash : null,
          sessionSecret: parsed.sessionSecret,
          teachers: parsed.teachers,
          bundles: parsed.bundles && typeof parsed.bundles === 'object' ? parsed.bundles : {},
          trialConfigs:
            parsed.trialConfigs && typeof parsed.trialConfigs === 'object'
              ? parsed.trialConfigs
              : {},
          publicTrialConfig:
            parsed.publicTrialConfig && typeof parsed.publicTrialConfig === 'object'
              ? normalizePublicTrialConfig(parsed.publicTrialConfig)
              : { ...DEFAULT_PUBLIC_TRIAL_CONFIG },
        };
      }
    } catch {
      // fall through
    }
  }
  const initial: LocalAuthStore = {
    adminPassHash: null,
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    teachers: [],
  };
  writeLocalStore(initial);
  return initial;
}

function writeLocalStore(store: LocalAuthStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

// ==================== PUBLIC UNIFIED STORAGE API ====================
let fallbackSessionSecret: string | null = null;

export async function checkBackendHealth(): Promise<{
  storageMode: 'supabase' | 'local';
  supabaseReady: boolean;
  schemaError: string | null;
}> {
  if (!isSupabaseConfigured()) {
    return { storageMode: 'local', supabaseReady: false, schemaError: null };
  }
  try {
    await supabaseRequest<SupabaseTeacherRow[]>('teacher_accounts?select=id&limit=1');
    return { storageMode: 'supabase', supabaseReady: true, schemaError: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Supabase connection error';
    return { storageMode: 'supabase', supabaseReady: false, schemaError: msg };
  }
}

export async function getSessionSecret(): Promise<string> {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;

  if (isSupabaseConfigured()) {
    try {
      const rows = await supabaseRequest<SupabaseSettingRow[]>(
        "admin_settings?key=eq.session_secret&select=key,value"
      );
      if (rows[0]?.value) return rows[0].value;
      const generated = crypto.randomBytes(32).toString('hex');
      await supabaseRequest('admin_settings', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: { key: 'session_secret', value: generated },
      });
      return generated;
    } catch {
      if (!fallbackSessionSecret) {
        fallbackSessionSecret = crypto.randomBytes(32).toString('hex');
      }
      return fallbackSessionSecret;
    }
  }

  return readLocalStore().sessionSecret;
}

export async function getAdminPassHash(): Promise<string | null> {
  if (isSupabaseConfigured()) {
    try {
      const rows = await supabaseRequest<SupabaseSettingRow[]>(
        "admin_settings?key=eq.admin_pass_hash&select=key,value"
      );
      return rows[0]?.value || null;
    } catch {
      return null;
    }
  }
  return readLocalStore().adminPassHash;
}

export async function setAdminPassHash(hash: string): Promise<void> {
  if (isSupabaseConfigured()) {
    await supabaseRequest('admin_settings', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: { key: 'admin_pass_hash', value: hash },
    });
    return;
  }
  const store = readLocalStore();
  store.adminPassHash = hash;
  writeLocalStore(store);
}

export function normalizeTrialLimits(raw: unknown): TrialLimitsRecord | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<TrialLimitsRecord>;
  if (!obj.isTrial) return undefined;
  return {
    isTrial: true,
    maxClasses: Math.max(1, Math.min(20, Math.round(Number(obj.maxClasses) || 1))),
    maxStudents: Math.max(2, Math.min(60, Math.round(Number(obj.maxStudents) || 6))),
    disableBackupExport: obj.disableBackupExport !== false,
  };
}

export function normalizePublicTrialConfig(raw: unknown): PublicTrialConfigRecord {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<PublicTrialConfigRecord>;
  return {
    enabled: Boolean(obj.enabled),
    durationHours: Math.max(1, Math.min(720, Math.round(Number(obj.durationHours) || 72))),
    maxClasses: Math.max(1, Math.min(20, Math.round(Number(obj.maxClasses) || 1))),
    maxStudents: Math.max(2, Math.min(60, Math.round(Number(obj.maxStudents) || 6))),
    disableBackupExport: obj.disableBackupExport !== false,
  };
}

async function readTrialConfigMap(): Promise<Record<string, TrialLimitsRecord>> {
  if (isSupabaseConfigured()) {
    try {
      const rows = await supabaseRequest<SupabaseSettingRow[]>(
        "admin_settings?key=eq.teacher_trial_configs&select=key,value"
      );
      if (!rows[0]?.value) return {};
      const parsed = JSON.parse(rows[0].value) as Record<string, TrialLimitsRecord>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return readLocalStore().trialConfigs || {};
}

async function writeTrialConfigMap(map: Record<string, TrialLimitsRecord>): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      await supabaseRequest('admin_settings', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: { key: 'teacher_trial_configs', value: JSON.stringify(map) },
      });
    } catch {
      // non-fatal
    }
    return;
  }
  const store = readLocalStore();
  store.trialConfigs = map;
  writeLocalStore(store);
}

export async function getPublicTrialConfig(): Promise<PublicTrialConfigRecord> {
  if (isSupabaseConfigured()) {
    try {
      const rows = await supabaseRequest<SupabaseSettingRow[]>(
        "admin_settings?key=eq.public_trial_config&select=key,value"
      );
      if (!rows[0]?.value) return { ...DEFAULT_PUBLIC_TRIAL_CONFIG };
      return normalizePublicTrialConfig(JSON.parse(rows[0].value));
    } catch {
      return { ...DEFAULT_PUBLIC_TRIAL_CONFIG };
    }
  }
  return normalizePublicTrialConfig(readLocalStore().publicTrialConfig);
}

export async function setPublicTrialConfig(
  raw: Partial<PublicTrialConfigRecord>
): Promise<PublicTrialConfigRecord> {
  const normalized = normalizePublicTrialConfig(raw);
  if (isSupabaseConfigured()) {
    await supabaseRequest('admin_settings', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: { key: 'public_trial_config', value: JSON.stringify(normalized) },
    });
    return normalized;
  }
  const store = readLocalStore();
  store.publicTrialConfig = normalized;
  writeLocalStore(store);
  return normalized;
}

export async function listTeachers(): Promise<TeacherAccountRecord[]> {
  const trialMap = await readTrialConfigMap();
  if (isSupabaseConfigured()) {
    const rows = await supabaseRequest<SupabaseTeacherRow[]>(
      'teacher_accounts?select=*&order=created_at.desc'
    );
    return rows.map((row) => {
      const rec = mapSupabaseRow(row);
      const t = normalizeTrialLimits(trialMap[rec.id]);
      if (t) rec.trial = t;
      return rec;
    });
  }
  return readLocalStore()
    .teachers.slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((rec) => {
      const t = normalizeTrialLimits(rec.trial || trialMap[rec.id]);
      return t ? { ...rec, trial: t } : { ...rec, trial: undefined };
    });
}

export async function findTeacherById(id: string): Promise<TeacherAccountRecord | null> {
  const trialMap = await readTrialConfigMap();
  if (isSupabaseConfigured()) {
    const rows = await supabaseRequest<SupabaseTeacherRow[]>(
      `teacher_accounts?id=eq.${encodeURIComponent(id)}&select=*&limit=1`
    );
    if (!rows[0]) return null;
    const rec = mapSupabaseRow(rows[0]);
    const t = normalizeTrialLimits(trialMap[rec.id]);
    if (t) rec.trial = t;
    return rec;
  }
  const rec = readLocalStore().teachers.find((t) => t.id === id) || null;
  if (!rec) return null;
  const t = normalizeTrialLimits(rec.trial || trialMap[rec.id]);
  return t ? { ...rec, trial: t } : { ...rec, trial: undefined };
}

export async function findTeacherByUsername(
  username: string
): Promise<TeacherAccountRecord | null> {
  const cleanLower = username.trim().toLowerCase();
  if (!cleanLower) return null;
  const trialMap = await readTrialConfigMap();

  if (isSupabaseConfigured()) {
    // Escape LIKE wildcards so '_' or '%' are treated literally, then assert exact lowercase match
    const escaped = cleanLower.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
    const rows = await supabaseRequest<SupabaseTeacherRow[]>(
      `teacher_accounts?username=ilike.${encodeURIComponent(escaped)}&select=*`
    );
    const exact = rows.find((r) => r.username.toLowerCase() === cleanLower);
    if (!exact) return null;
    const rec = mapSupabaseRow(exact);
    const t = normalizeTrialLimits(trialMap[rec.id]);
    if (t) rec.trial = t;
    return rec;
  }
  const rec = readLocalStore().teachers.find((t) => t.username.toLowerCase() === cleanLower) || null;
  if (!rec) return null;
  const t = normalizeTrialLimits(rec.trial || trialMap[rec.id]);
  return t ? { ...rec, trial: t } : { ...rec, trial: undefined };
}

export async function createTeacher(input: {
  fullName: string;
  username: string;
  password: string;
  expiresAt: number;
  active: boolean;
  notes: string;
  trial?: TrialLimitsRecord;
}): Promise<TeacherAccountRecord> {
  const now = Date.now();
  const id = `tch_${crypto.randomBytes(6).toString('hex')}`;
  const passwordHash = hashPassword(input.password);
  const normalizedTrial = normalizeTrialLimits(input.trial);

  if (isSupabaseConfigured()) {
    const rows = await supabaseRequest<SupabaseTeacherRow[]>('teacher_accounts', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        id,
        full_name: input.fullName,
        username: input.username,
        password_hash: passwordHash,
        expires_at: new Date(input.expiresAt).toISOString(),
        active: input.active,
        notes: input.notes,
        offline_exports_count: 0,
      },
    });
    const created = mapSupabaseRow(rows[0]);
    if (normalizedTrial) {
      const map = await readTrialConfigMap();
      map[created.id] = normalizedTrial;
      await writeTrialConfigMap(map);
      created.trial = normalizedTrial;
    }
    return created;
  }

  const store = readLocalStore();
  const rec: TeacherAccountRecord = {
    id,
    fullName: input.fullName,
    username: input.username,
    passwordHash,
    expiresAt: input.expiresAt,
    active: input.active,
    notes: input.notes,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
    offlineExportsCount: 0,
    lastOfflineExportAt: null,
    ...(normalizedTrial ? { trial: normalizedTrial } : {}),
  };
  store.teachers.push(rec);
  if (normalizedTrial) {
    if (!store.trialConfigs) store.trialConfigs = {};
    store.trialConfigs[rec.id] = normalizedTrial;
  }
  writeLocalStore(store);
  return rec;
}

export async function updateTeacher(
  id: string,
  patch: {
    fullName?: string;
    active?: boolean;
    notes?: string;
    password?: string;
    expiresAt?: number;
    trial?: TrialLimitsRecord | null;
  }
): Promise<TeacherAccountRecord | null> {
  const trialPatchRequested = patch.trial !== undefined;
  const normalizedTrial = patch.trial ? normalizeTrialLimits(patch.trial) : undefined;

  if (isSupabaseConfigured()) {
    const body: Record<string, unknown> = {};
    if (patch.fullName !== undefined) body.full_name = patch.fullName;
    if (patch.active !== undefined) body.active = patch.active;
    if (patch.notes !== undefined) body.notes = patch.notes;
    if (patch.password !== undefined) body.password_hash = hashPassword(patch.password);
    if (patch.expiresAt !== undefined) body.expires_at = new Date(patch.expiresAt).toISOString();

    const rows =
      Object.keys(body).length > 0
        ? await supabaseRequest<SupabaseTeacherRow[]>(
            `teacher_accounts?id=eq.${encodeURIComponent(id)}`,
            {
              method: 'PATCH',
              prefer: 'return=representation',
              body,
            }
          )
        : await supabaseRequest<SupabaseTeacherRow[]>(
            `teacher_accounts?id=eq.${encodeURIComponent(id)}&select=*&limit=1`
          );
    if (!rows[0]) return null;
    const updated = mapSupabaseRow(rows[0]);
    const map = await readTrialConfigMap();
    if (trialPatchRequested) {
      if (normalizedTrial) map[id] = normalizedTrial;
      else delete map[id];
      await writeTrialConfigMap(map);
    }
    const effectiveTrial = normalizeTrialLimits(map[id]);
    if (effectiveTrial) updated.trial = effectiveTrial;
    return updated;
  }

  const store = readLocalStore();
  const idx = store.teachers.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  const target = store.teachers[idx];
  if (patch.fullName !== undefined) target.fullName = patch.fullName;
  if (patch.active !== undefined) target.active = patch.active;
  if (patch.notes !== undefined) target.notes = patch.notes;
  if (patch.password !== undefined) target.passwordHash = hashPassword(patch.password);
  if (patch.expiresAt !== undefined) target.expiresAt = patch.expiresAt;
  if (trialPatchRequested) {
    if (!store.trialConfigs) store.trialConfigs = {};
    if (normalizedTrial) {
      target.trial = normalizedTrial;
      store.trialConfigs[id] = normalizedTrial;
    } else {
      delete target.trial;
      delete store.trialConfigs[id];
    }
  }
  target.updatedAt = Date.now();
  store.teachers[idx] = target;
  writeLocalStore(store);
  return target;
}

export async function deleteTeacher(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const rows = await supabaseRequest<SupabaseTeacherRow[]>(
      `teacher_accounts?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        prefer: 'return=representation',
      }
    );
    const deleted = Array.isArray(rows) && rows.length > 0;
    if (deleted) {
      const map = await readTrialConfigMap();
      if (map[id]) {
        delete map[id];
        await writeTrialConfigMap(map);
      }
    }
    return deleted;
  }

  const store = readLocalStore();
  const before = store.teachers.length;
  store.teachers = store.teachers.filter((t) => t.id !== id);
  if (store.teachers.length === before) return false;
  if (store.trialConfigs && store.trialConfigs[id]) {
    delete store.trialConfigs[id];
  }
  writeLocalStore(store);
  return true;
}

export async function recordTeacherLogin(id: string): Promise<void> {
  const now = Date.now();
  if (isSupabaseConfigured()) {
    await supabaseRequest(`teacher_accounts?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { last_login_at: new Date(now).toISOString() },
    });
    return;
  }
  const store = readLocalStore();
  const target = store.teachers.find((t) => t.id === id);
  if (target) {
    target.lastLoginAt = now;
    writeLocalStore(store);
  }
}

export async function recordOfflineExport(id: string): Promise<TeacherAccountRecord | null> {
  const now = Date.now();
  if (isSupabaseConfigured()) {
    const current = await findTeacherById(id);
    if (!current) return null;
    const rows = await supabaseRequest<SupabaseTeacherRow[]>(
      `teacher_accounts?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: {
          offline_exports_count: (current.offlineExportsCount || 0) + 1,
          last_offline_export_at: new Date(now).toISOString(),
        },
      }
    );
    return rows[0] ? mapSupabaseRow(rows[0]) : null;
  }

  const store = readLocalStore();
  const target = store.teachers.find((t) => t.id === id);
  if (!target) return null;
  target.offlineExportsCount = (target.offlineExportsCount || 0) + 1;
  target.lastOfflineExportAt = now;
  target.updatedAt = now;
  writeLocalStore(store);
  return target;
}

export async function saveOfflineBundleMeta(meta: OfflineBundleMeta): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      await supabaseRequest('admin_settings', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: {
          key: `bundle_meta_${meta.bundleId}`,
          value: JSON.stringify(meta),
        },
      });
    } catch {
      // non-fatal metadata cache
    }
    return;
  }
  const store = readLocalStore();
  if (!store.bundles) store.bundles = {};
  store.bundles[meta.bundleId] = meta;
  writeLocalStore(store);
}

export async function getOfflineBundleMeta(bundleId: string): Promise<OfflineBundleMeta | null> {
  if (!/^[a-f0-9]{8}$/i.test(bundleId)) return null;
  const cleanId = bundleId.toLowerCase();
  if (isSupabaseConfigured()) {
    try {
      const rows = await supabaseRequest<SupabaseSettingRow[]>(
        `admin_settings?key=eq.${encodeURIComponent(`bundle_meta_${cleanId}`)}&select=key,value&limit=1`
      );
      if (!rows[0]?.value) return null;
      return JSON.parse(rows[0].value) as OfflineBundleMeta;
    } catch {
      return null;
    }
  }
  const store = readLocalStore();
  return store.bundles?.[cleanId] || null;
}
