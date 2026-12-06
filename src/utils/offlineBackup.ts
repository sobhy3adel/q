import { ClassRoom, ColorMode, DeletedClassRecord, Language, ThemeId, UiStyleId } from '../types/league';

export interface OfflineBackupSnapshot {
  app: string;
  version: 1;
  updatedAt: string;
  backupName?: string;
  teacher: {
    username: string;
    fullName: string;
  };
  summary: {
    classesCount: number;
    deletedClassesCount?: number;
    totalStudents: number;
    totalMatches: number;
    classNames: string[];
  };
  activeClassId: string | null;
  classes: ClassRoom[];
  deletedClasses?: DeletedClassRecord[];
  settings?: {
    lang: Language;
    uiStyle?: UiStyleId;
    colorMode?: ColorMode;
    isDark: boolean;
    theme?: ThemeId;
    autoSpotlight: boolean;
  };
  bundleId?: string;
}

interface FileSystemWritableStreamLike {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

export interface FileSystemFileHandleLike {
  name?: string;
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  createWritable: () => Promise<FileSystemWritableStreamLike>;
}

interface FileSystemDirectoryHandleLike {
  getFileHandle: (
    name: string,
    opts?: { create?: boolean }
  ) => Promise<FileSystemFileHandleLike>;
}

const DB_NAME = 'ppt_offline_backup_db';
const STORE_NAME = 'kv';
const DB_VERSION = 1;

export const DEFAULT_BACKUP_BASENAME = 'ClassArena_Backup';

export function sanitizeBackupName(raw?: string): string {
  const trimmed = String(raw || '')
    .trim()
    .replace(/\.json$/i, '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return trimmed || DEFAULT_BACKUP_BASENAME;
}

export function isLegacyPerUserBackupName(raw?: string, username?: string): boolean {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\.json$/i, '');
  if (!cleaned) return false;
  if (/^ClassArena_.+_Backup$/i.test(cleaned)) return true;
  if (username) {
    const cleanUser = username
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (cleanUser && cleaned.toLowerCase() === `classarena_${cleanUser.toLowerCase()}_backup`) {
      return true;
    }
  }
  return false;
}

export function normalizeBackupName(raw?: string, username?: string): string {
  if (!raw || isLegacyPerUserBackupName(raw, username)) {
    return DEFAULT_BACKUP_BASENAME;
  }
  return sanitizeBackupName(raw);
}

export function toBackupFilename(raw?: string): string {
  return `${sanitizeBackupName(raw)}.json`;
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function isHttpOrigin(): boolean {
  try {
    return typeof window !== 'undefined' && window.location.protocol.startsWith('http');
  } catch {
    return false;
  }
}

export async function probeSameFolderBackup(
  backupName: string
): Promise<{
  available: boolean;
  isLocalFolderBridge?: boolean;
  file?: string;
  snapshot?: OfflineBackupSnapshot | null;
}> {
  if (!isHttpOrigin()) {
    return { available: false };
  }
  const filename = toBackupFilename(backupName);
  try {
    const resp = await fetch(`/__offline_backup?filename=${encodeURIComponent(filename)}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (resp.ok) {
      const ctype = resp.headers.get('content-type') || '';
      if (ctype.includes('application/json')) {
        const data = (await resp.json()) as {
          ok?: boolean;
          bridge?: string;
          file?: string;
          snapshot?: OfflineBackupSnapshot | null;
        };
        if (data?.ok) {
          return {
            available: true,
            isLocalFolderBridge: data.bridge === 'ppt-local-folder',
            file: data.file,
            snapshot: data.snapshot ?? null,
          };
        }
      }
    }
  } catch {
    // ignore
  }
  return { available: false };
}

async function pushSameFolderBackup(snapshot: OfflineBackupSnapshot): Promise<string | null> {
  if (!isHttpOrigin()) return null;
  const filename = toBackupFilename(snapshot.backupName);
  try {
    const resp = await fetch(`/__offline_backup?filename=${encodeURIComponent(filename)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot, null, 2),
      keepalive: true,
    });
    if (!resp.ok) return null;
    const data = (await resp.json().catch(() => null)) as { ok?: boolean; file?: string } | null;
    if (data?.ok) return data.file || filename;
    return null;
  } catch {
    return null;
  }
}

export function beaconSameFolderBackup(snapshot: OfflineBackupSnapshot): void {
  if (!isHttpOrigin()) return;
  const filename = toBackupFilename(snapshot.backupName);
  const url = `/__offline_backup?filename=${encodeURIComponent(filename)}`;
  const json = JSON.stringify(snapshot, null, 2);
  try {
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const ok = navigator.sendBeacon(
        url,
        new Blob([json], { type: 'application/json' })
      );
      if (ok) return;
    }
    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: json,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore
  }
}

export function getLocalSnapshotUpdatedAt(key: string): number {
  try {
    const val = Number(localStorage.getItem(`ppt_offline_snap_ts_${key}`) || '0');
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

export function markLocalSnapshotUpdatedAt(key: string, ms = Date.now()): void {
  try {
    localStorage.setItem(`ppt_offline_snap_ts_${key}`, String(ms));
  } catch {
    // ignore
  }
}

export function canPickBackupFile(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      showSaveFilePicker?: unknown;
      showDirectoryPicker?: unknown;
    };
    return (
      typeof w.showSaveFilePicker === 'function' ||
      typeof w.showDirectoryPicker === 'function'
    );
  } catch {
    return false;
  }
}

export async function pickAndSaveBackupHandle(
  backupKey: string,
  suggestedName: string
): Promise<{ handle: FileSystemFileHandleLike | null; blockedByOrigin: boolean }> {
  if (!canPickBackupFile()) {
    return { handle: null, blockedByOrigin: true };
  }
  const w = window as unknown as {
    showSaveFilePicker?: (opts: unknown) => Promise<FileSystemFileHandleLike>;
    showDirectoryPicker?: (opts: unknown) => Promise<FileSystemDirectoryHandleLike>;
  };

  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({
        id: 'ppt_backup_file',
        suggestedName,
        types: [
          {
            description: 'Class Arena Backup',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      await idbSet(`handle_${backupKey}`, handle);
      return { handle, blockedByOrigin: false };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError') {
        return { handle: null, blockedByOrigin: false };
      }
      if (name === 'SecurityError') {
        return { handle: null, blockedByOrigin: true };
      }
    }
  }

  if (typeof w.showDirectoryPicker === 'function') {
    try {
      const dirHandle = await w.showDirectoryPicker({
        id: 'ppt_backup_folder',
        mode: 'readwrite',
      });
      const handle = await dirHandle.getFileHandle(suggestedName, { create: true });
      await idbSet(`handle_${backupKey}`, handle);
      return { handle, blockedByOrigin: false };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError') {
        return { handle: null, blockedByOrigin: false };
      }
      return { handle: null, blockedByOrigin: true };
    }
  }

  return { handle: null, blockedByOrigin: true };
}

export async function pickBackupDirectoryFileHandle(
  backupKey: string,
  suggestedName: string
): Promise<{ handle: FileSystemFileHandleLike | null; blockedByOrigin: boolean }> {
  if (typeof window === 'undefined' || !window.isSecureContext) {
    return { handle: null, blockedByOrigin: true };
  }
  const w = window as unknown as {
    showDirectoryPicker?: (opts: unknown) => Promise<FileSystemDirectoryHandleLike>;
  };
  if (typeof w.showDirectoryPicker !== 'function') {
    return pickAndSaveBackupHandle(backupKey, suggestedName);
  }
  try {
    const dirHandle = await w.showDirectoryPicker({
      id: 'ppt_backup_folder',
      mode: 'readwrite',
    });
    const handle = await dirHandle.getFileHandle(suggestedName, { create: true });
    await idbSet(`handle_${backupKey}`, handle);
    return { handle, blockedByOrigin: false };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') {
      return { handle: null, blockedByOrigin: false };
    }
    return pickAndSaveBackupHandle(backupKey, suggestedName);
  }
}

export async function loadSavedBackupHandle(
  backupKey: string
): Promise<FileSystemFileHandleLike | null> {
  return idbGet<FileSystemFileHandleLike>(`handle_${backupKey}`);
}

export async function clearSavedBackupHandle(backupKey: string): Promise<void> {
  await idbDelete(`handle_${backupKey}`);
}

export async function purgeAllLegacyBackupHandles(username?: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        const key = String(cursor.key || '');
        if (key.startsWith('handle_')) {
          const val = cursor.value as FileSystemFileHandleLike | null;
          if (val?.name && isLegacyPerUserBackupName(val.name, username)) {
            cursor.delete();
          }
        }
        cursor.continue();
      };
      req.onerror = () => resolve();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadSavedSnapshot(
  backupKey: string
): Promise<OfflineBackupSnapshot | null> {
  return idbGet<OfflineBackupSnapshot>(`snapshot_${backupKey}`);
}

const activeWriteBundles = new Set<string>();
const pendingWrites = new Map<
  string,
  {
    snapshot: OfflineBackupSnapshot;
    fileHandle: FileSystemFileHandleLike | null;
    allowRequestPermission: boolean;
    useSameFolderBridge: boolean;
  }
>();

export interface BackupPersistResult {
  wroteDisk: boolean;
  needsPermission: boolean;
  sameFolderFile?: string;
}

async function writeSnapshotOnce(
  backupKey: string,
  snapshot: OfflineBackupSnapshot,
  fileHandle: FileSystemFileHandleLike | null,
  allowRequestPermission: boolean,
  useSameFolderBridge: boolean
): Promise<BackupPersistResult> {
  await idbSet(`snapshot_${backupKey}`, snapshot);

  const hasContent =
    (snapshot.classes?.length || 0) > 0 || (snapshot.deletedClasses?.length || 0) > 0;
  if (!hasContent) {
    return { wroteDisk: false, needsPermission: false };
  }

  let wroteBridge = false;
  let bridgeFile: string | undefined;
  if (useSameFolderBridge) {
    const file = await pushSameFolderBackup(snapshot);
    if (file) {
      wroteBridge = true;
      bridgeFile = file;
    }
  }

  if (!fileHandle) {
    return wroteBridge
      ? { wroteDisk: true, needsPermission: false, sameFolderFile: bridgeFile }
      : { wroteDisk: false, needsPermission: false };
  }
  if (fileHandle.name && isLegacyPerUserBackupName(fileHandle.name, snapshot.teacher?.username)) {
    await clearSavedBackupHandle(backupKey);
    return wroteBridge
      ? { wroteDisk: true, needsPermission: false, sameFolderFile: bridgeFile }
      : { wroteDisk: false, needsPermission: false };
  }
  try {
    let perm: 'granted' | 'denied' | 'prompt' = 'granted';
    if (fileHandle.queryPermission) {
      perm = await fileHandle.queryPermission({ mode: 'readwrite' });
    }
    if (perm !== 'granted' && allowRequestPermission && fileHandle.requestPermission) {
      perm = await fileHandle.requestPermission({ mode: 'readwrite' });
    }
    if (perm !== 'granted') {
      return { wroteDisk: wroteBridge, needsPermission: true, sameFolderFile: bridgeFile };
    }
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(snapshot, null, 2));
    await writable.close();
    return { wroteDisk: true, needsPermission: false, sameFolderFile: bridgeFile };
  } catch {
    return { wroteDisk: wroteBridge, needsPermission: true, sameFolderFile: bridgeFile };
  }
}

export async function persistOfflineSnapshotSilently(
  backupKey: string,
  snapshot: OfflineBackupSnapshot,
  fileHandle: FileSystemFileHandleLike | null,
  allowRequestPermission = false,
  useSameFolderBridge = false
): Promise<BackupPersistResult> {
  if (activeWriteBundles.has(backupKey)) {
    pendingWrites.set(backupKey, {
      snapshot,
      fileHandle,
      allowRequestPermission,
      useSameFolderBridge,
    });
    return { wroteDisk: false, needsPermission: false };
  }

  activeWriteBundles.add(backupKey);
  let lastResult: BackupPersistResult = { wroteDisk: false, needsPermission: false };
  try {
    lastResult = await writeSnapshotOnce(
      backupKey,
      snapshot,
      fileHandle,
      allowRequestPermission,
      useSameFolderBridge
    );
    while (pendingWrites.has(backupKey)) {
      const next = pendingWrites.get(backupKey)!;
      pendingWrites.delete(backupKey);
      lastResult = await writeSnapshotOnce(
        backupKey,
        next.snapshot,
        next.fileHandle,
        next.allowRequestPermission,
        next.useSameFolderBridge
      );
    }
  } finally {
    activeWriteBundles.delete(backupKey);
  }
  return lastResult;
}
