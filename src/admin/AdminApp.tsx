import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileKey2,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { PublicTrialConfig, TrialLimits } from '../types/auth';
import { Language } from '../types/league';
import { APP_LOGO_URL, PPT_LOGO_URL } from '../utils/i18n';

interface TeacherAccount {
  id: string;
  fullName: string;
  username: string;
  expiresAt: number;
  active: boolean;
  notes: string;
  createdAt: number;
  updatedAt: number;
  lastLoginAt: number | null;
  offlineExportsCount: number;
  lastOfflineExportAt: number | null;
  trial?: TrialLimits;
}

type StatusFilter = 'all' | 'active' | 'expiring' | 'expired' | 'suspended';

const STORAGE_ADMIN_LANG = 'pptAdminLang';
const STORAGE_ADMIN_THEME = 'pptAdminTheme';

function formatDateTime(ts: number | null, lang: Language): string {
  if (!ts) return lang === 'ar' ? 'لم يسجل بعد' : 'Never';
  try {
    return new Date(ts).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ts).toISOString().slice(0, 16).replace('T', ' ');
  }
}

function toDatetimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export const AdminApp: React.FC = () => {
  const [lang, setLang] = useState<Language>(() => {
    try {
      return localStorage.getItem(STORAGE_ADMIN_LANG) === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ADMIN_THEME);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  const ar = lang === 'ar';

  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [envManaged, setEnvManaged] = useState(false);
  const [storageMode, setStorageMode] = useState<'supabase' | 'local'>('local');
  const [supabaseReady, setSupabaseReady] = useState(false);
  const [canCompileExeDirectly, setCanCompileExeDirectly] = useState(false);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('pptAdminSessionToken') || null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (adminToken) sessionStorage.setItem('pptAdminSessionToken', adminToken);
      else sessionStorage.removeItem('pptAdminSessionToken');
    } catch {
      // ignore
    }
  }, [adminToken]);

  // Supabase SQL Modal
  const [sqlModalOpen, setSqlModalOpen] = useState(false);
  const [sqlText, setSqlText] = useState('');
  const [sqlLoading, setSqlLoading] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  // Auth Gate Form
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Accounts State
  const [accounts, setAccounts] = useState<TeacherAccount[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [bannerNotice, setBannerNotice] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);

  // Create Account Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [cFullName, setCFullName] = useState('');
  const [cUsername, setCUsername] = useState('');
  const [cPassword, setCPassword] = useState('');
  const [cDurationMode, setCDurationMode] = useState<'days' | 'date'>('days');
  const [cDays, setCDays] = useState(30);
  const [cCustomDate, setCCustomDate] = useState(() =>
    toDatetimeLocalValue(Date.now() + 30 * 86400000)
  );
  const [cNotes, setCNotes] = useState('');
  const [cIsTrial, setCIsTrial] = useState(false);
  const [cMaxClasses, setCMaxClasses] = useState(1);
  const [cMaxStudents, setCMaxStudents] = useState(6);
  const [cDisableBackup, setCDisableBackup] = useState(true);
  const [cBusy, setCBusy] = useState(false);
  const [cErr, setCErr] = useState('');

  // Edit / Extend Modal
  const [editingAccount, setEditingAccount] = useState<TeacherAccount | null>(null);
  const [eFullName, setEFullName] = useState('');
  const [eNewPassword, setENewPassword] = useState('');
  const [eExpiryDate, setEExpiryDate] = useState('');
  const [eActive, setEActive] = useState(true);
  const [eNotes, setENotes] = useState('');
  const [eIsTrial, setEIsTrial] = useState(false);
  const [eMaxClasses, setEMaxClasses] = useState(1);
  const [eMaxStudents, setEMaxStudents] = useState(6);
  const [eDisableBackup, setEDisableBackup] = useState(true);
  const [eBusy, setEBusy] = useState(false);
  const [eErr, setEErr] = useState('');

  // Export Encrypted Offline HTML / EXE Modal (Device-Bound or Stripped Public Trial)
  const [exportTarget, setExportTarget] = useState<TeacherAccount | 'custom' | null>(null);
  const [xFormat, setXFormat] = useState<'html' | 'exe'>('html');
  const [xFullName, setXFullName] = useState('');
  const [xUsername, setXUsername] = useState('');
  const [xDurationMode, setXDurationMode] = useState<'days' | 'date'>('days');
  const [xDays, setXDays] = useState(30);
  const [xCustomDate, setXCustomDate] = useState(() =>
    toDatetimeLocalValue(Date.now() + 30 * 86400000)
  );
  const [xIsTrial, setXIsTrial] = useState(false);
  const [xLicenseMode, setXLicenseMode] = useState<'device' | 'trial-open'>('device');
  const [xMaxClasses, setXMaxClasses] = useState(1);
  const [xMaxStudents, setXMaxStudents] = useState(6);
  const [xDisableBackup, setXDisableBackup] = useState(true);
  const [xBusy, setXBusy] = useState(false);
  const [xErr, setXErr] = useState('');

  // Public Web Trial Settings Modal
  const [trialSettingsOpen, setTrialSettingsOpen] = useState(false);
  const [publicTrialConfig, setPublicTrialConfig] = useState<PublicTrialConfig>({
    enabled: false,
    durationHours: 24,
    maxClasses: 1,
    maxStudents: 6,
    disableBackupExport: true,
  });
  const [trialSettingsLoading, setTrialSettingsLoading] = useState(false);
  const [trialSettingsSaving, setTrialSettingsSaving] = useState(false);
  const [trialSettingsErr, setTrialSettingsErr] = useState('');

  // Generate Device Activation Key Modal
  const [actModalOpen, setActModalOpen] = useState(false);
  const [actRequestCode, setActRequestCode] = useState('');
  const [actBusy, setActBusy] = useState(false);
  const [actErr, setActErr] = useState('');
  const [actCopied, setActCopied] = useState(false);
  const [actResult, setActResult] = useState<{
    activationKey: string;
    bundleId: string;
    deviceTagHex: string;
    expiresAt: number;
    meta?: { fullName?: string; username?: string } | null;
  } | null>(null);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<TeacherAccount | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = ar ? 'rtl' : 'ltr';
    document.title = ar ? 'لوحة إدارة الحسابات — PPT Admin' : 'Account Admin Portal — PPT';
    try {
      localStorage.setItem(STORAGE_ADMIN_LANG, lang);
    } catch {
      // ignore
    }
  }, [lang, ar]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_ADMIN_THEME, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  const showNotice = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setBannerNotice({ message, tone });
    window.setTimeout(() => {
      setBannerNotice((prev) => (prev?.message === message ? null : prev));
    }, 3400);
  }, []);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const resp = await fetch('/api/admin/status');
      const data = await resp.json();
      setConfigured(Boolean(data?.configured));
      setEnvManaged(Boolean(data?.envManaged));
      setStorageMode(data?.storageMode === 'supabase' ? 'supabase' : 'local');
      setSupabaseReady(Boolean(data?.supabaseReady));
      setCanCompileExeDirectly(Boolean(data?.canCompileExeDirectly));
      setSchemaError(typeof data?.schemaError === 'string' ? data.schemaError : null);
    } catch {
      setAuthError(
        ar ? 'تعذر الاتصال بالسيرفر.' : 'Unable to reach server.'
      );
    } finally {
      setStatusLoading(false);
    }
  }, [ar]);

  const openSqlModal = async () => {
    setSqlModalOpen(true);
    setSqlCopied(false);
    if (sqlText || !adminToken) return;
    setSqlLoading(true);
    try {
      const resp = await fetch('/api/admin/sql', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && typeof data?.sql === 'string') {
        setSqlText(data.sql);
      }
    } catch {
      showNotice(ar ? 'تعذر تحميل ملف SQL.' : 'Failed to load SQL schema.', 'error');
    } finally {
      setSqlLoading(false);
    }
  };

  const handleCopySql = async () => {
    if (!sqlText) return;
    try {
      await navigator.clipboard.writeText(sqlText);
      setSqlCopied(true);
      window.setTimeout(() => setSqlCopied(false), 2400);
    } catch {
      showNotice(ar ? 'تعذر النسخ التلقائي، حدد النص وانسخه.' : 'Copy failed; select manually.', 'error');
    }
  };

  const handleDownloadSql = () => {
    if (!sqlText) return;
    const blob = new Blob([sqlText], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'supabase_schema.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const fetchAccounts = useCallback(
    async (token: string) => {
      setAccountsLoading(true);
      try {
        const resp = await fetch('/api/admin/accounts', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (resp.status === 401) {
          setAdminToken(null);
          return;
        }
        const data = await resp.json();
        if (Array.isArray(data?.accounts)) {
          setAccounts(data.accounts);
        }
      } catch {
        showNotice(
          ar ? 'حدث خطأ أثناء تحميل الحسابات.' : 'Failed to load accounts.',
          'error'
        );
      } finally {
        setAccountsLoading(false);
      }
    },
    [ar, showNotice]
  );

  useEffect(() => {
    if (adminToken) {
      fetchAccounts(adminToken);
    }
  }, [adminToken, fetchAccounts]);

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!configured) {
      if (passcode.trim().length < 6) {
        setAuthError(
          ar
            ? 'يجب أن تكون كلمة مرور الإدارة 6 أحرف أو أرقام على الأقل.'
            : 'Admin passcode must be at least 6 characters.'
        );
        return;
      }
      if (passcode !== confirmPasscode) {
        setAuthError(
          ar ? 'كلمتا المرور غير متطابقتين.' : 'Passcodes do not match.'
        );
        return;
      }
    } else if (!passcode.trim()) {
      setAuthError(ar ? 'أدخل كلمة مرور الإدارة.' : 'Enter admin passcode.');
      return;
    }

    setAuthBusy(true);
    try {
      const endpoint = configured ? '/api/admin/login' : '/api/admin/setup';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.token) {
        setAuthError(
          data?.error ||
            (ar ? 'كلمة مرور الإدارة غير صحيحة.' : 'Invalid admin passcode.')
        );
        setAuthBusy(false);
        return;
      }
      setPasscode('');
      setConfirmPasscode('');
      setConfigured(true);
      setAdminToken(data.token);
    } catch {
      setAuthError(ar ? 'تعذر الاتصال بالسيرفر.' : 'Network error.');
    } finally {
      setAuthBusy(false);
    }
  };

  const getAccountStatus = (acc: TeacherAccount): Exclude<StatusFilter, 'all'> => {
    if (!acc.active) return 'suspended';
    const now = Date.now();
    if (now > acc.expiresAt) return 'expired';
    if (acc.expiresAt - now <= 7 * 86400000) return 'expiring';
    return 'active';
  };

  const kpis = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let expiredOrSuspended = 0;
    for (const acc of accounts) {
      const st = getAccountStatus(acc);
      if (st === 'active') active++;
      else if (st === 'expiring') {
        active++;
        expiring++;
      } else {
        expiredOrSuspended++;
      }
    }
    return { total: accounts.length, active, expiring, expiredOrSuspended };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      const st = getAccountStatus(acc);
      if (statusFilter === 'active' && st !== 'active' && st !== 'expiring') return false;
      if (statusFilter === 'expiring' && st !== 'expiring') return false;
      if (statusFilter === 'expired' && st !== 'expired') return false;
      if (statusFilter === 'suspended' && st !== 'suspended') return false;

      if (!q) return true;
      return (
        acc.fullName.toLowerCase().includes(q) ||
        acc.username.toLowerCase().includes(q) ||
        (acc.notes || '').toLowerCase().includes(q)
      );
    });
  }, [accounts, searchQuery, statusFilter]);

  const openCreateModal = () => {
    setCFullName('');
    setCUsername('');
    setCPassword('');
    setCDurationMode('days');
    setCDays(30);
    setCCustomDate(toDatetimeLocalValue(Date.now() + 30 * 86400000));
    setCNotes('');
    setCIsTrial(false);
    setCMaxClasses(1);
    setCMaxStudents(6);
    setCDisableBackup(true);
    setCErr('');
    setCreateOpen(true);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setCErr('');
    setCBusy(true);

    try {
      const payload: Record<string, unknown> = {
        fullName: cFullName.trim(),
        username: cUsername.trim(),
        password: cPassword,
        notes: cNotes.trim(),
        active: true,
        trial: cIsTrial
          ? {
              isTrial: true,
              maxClasses: Math.max(1, Number(cMaxClasses) || 1),
              maxStudents: Math.max(2, Number(cMaxStudents) || 6),
              disableBackupExport: Boolean(cDisableBackup),
            }
          : null,
      };
      if (cDurationMode === 'date') {
        const parsed = new Date(cCustomDate).getTime();
        if (!Number.isFinite(parsed) || parsed <= Date.now()) {
          setCErr(
            ar ? 'اختر تاريخ انتهاء في المستقبل.' : 'Choose a future expiration date.'
          );
          setCBusy(false);
          return;
        }
        payload.expiresAt = parsed;
      } else {
        payload.durationDays = Math.max(1, Number(cDays) || 30);
      }

      const resp = await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.account) {
        setCErr(data?.error || (ar ? 'تعذر إنشاء الحساب.' : 'Failed to create account.'));
        setCBusy(false);
        return;
      }

      setAccounts((prev) => [data.account, ...prev]);
      setCreateOpen(false);
      showNotice(
        ar
          ? `تم إنشاء حساب المعلم "${data.account.fullName}" بنجاح.`
          : `Created account for "${data.account.fullName}".`
      );
    } catch {
      setCErr(ar ? 'تعذر الاتصال بالسيرفر.' : 'Network error.');
    } finally {
      setCBusy(false);
    }
  };

  const openEditModal = (acc: TeacherAccount) => {
    setEditingAccount(acc);
    setEFullName(acc.fullName);
    setENewPassword('');
    setEExpiryDate(toDatetimeLocalValue(acc.expiresAt));
    setEActive(acc.active);
    setENotes(acc.notes || '');
    setEIsTrial(Boolean(acc.trial?.isTrial));
    setEMaxClasses(acc.trial?.maxClasses ?? 1);
    setEMaxStudents(acc.trial?.maxStudents ?? 6);
    setEDisableBackup(acc.trial?.disableBackupExport ?? true);
    setEErr('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editingAccount) return;
    const parsedExp = new Date(eExpiryDate).getTime();
    if (!Number.isFinite(parsedExp)) {
      setEErr(ar ? 'تاريخ الانتهاء غير صحيح.' : 'Invalid expiration date.');
      return;
    }
    setEErr('');
    setEBusy(true);

    try {
      const body: Record<string, unknown> = {
        fullName: eFullName.trim(),
        expiresAt: parsedExp,
        active: eActive,
        notes: eNotes.trim(),
        trial: eIsTrial
          ? {
              isTrial: true,
              maxClasses: Math.max(1, Number(eMaxClasses) || 1),
              maxStudents: Math.max(2, Number(eMaxStudents) || 6),
              disableBackupExport: Boolean(eDisableBackup),
            }
          : null,
      };
      if (eNewPassword.trim()) {
        body.password = eNewPassword;
      }
      const resp = await fetch(`/api/admin/accounts/${editingAccount.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(body),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.account) {
        setEErr(data?.error || (ar ? 'تعذر حفظ التعديلات.' : 'Failed to save changes.'));
        setEBusy(false);
        return;
      }

      setAccounts((prev) =>
        prev.map((a) => (a.id === data.account.id ? data.account : a))
      );
      setEditingAccount(null);
      showNotice(ar ? 'تم تحديث بيانات الحساب بنجاح.' : 'Account updated.');
    } catch {
      setEErr(ar ? 'تعذر الاتصال بالسيرفر.' : 'Network error.');
    } finally {
      setEBusy(false);
    }
  };

  const handleQuickPatch = async (
    acc: TeacherAccount,
    body: Record<string, unknown>,
    successMsg: string
  ) => {
    if (!adminToken) return;
    try {
      const resp = await fetch(`/api/admin/accounts/${acc.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(body),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.account) {
        setAccounts((prev) =>
          prev.map((a) => (a.id === data.account.id ? data.account : a))
        );
        showNotice(successMsg);
      } else {
        showNotice(data?.error || 'Error', 'error');
      }
    } catch {
      showNotice(ar ? 'تعذر الاتصال بالسيرفر.' : 'Network error.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!adminToken || !deleteTarget) return;
    setDeleteBusy(true);
    try {
      const resp = await fetch(`/api/admin/accounts/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (resp.ok) {
        setAccounts((prev) => prev.filter((a) => a.id !== deleteTarget.id));
        showNotice(
          ar
            ? `تم حذف حساب "${deleteTarget.fullName}".`
            : `Deleted "${deleteTarget.fullName}".`
        );
        setDeleteTarget(null);
      } else {
        showNotice(ar ? 'تعذر الحذف.' : 'Failed to delete account.', 'error');
      }
    } catch {
      showNotice(ar ? 'تعذر الاتصال بالسيرفر.' : 'Network error.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const openTrialSettingsModal = async () => {
    if (!adminToken) return;
    setTrialSettingsOpen(true);
    setTrialSettingsErr('');
    setTrialSettingsLoading(true);
    try {
      const resp = await fetch('/api/admin/trial-settings', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.config) {
        setPublicTrialConfig(data.config as PublicTrialConfig);
      }
    } catch {
      setTrialSettingsErr(ar ? 'تعذر تحميل إعدادات التجربة.' : 'Failed to load settings.');
    } finally {
      setTrialSettingsLoading(false);
    }
  };

  const handleSavePublicTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setTrialSettingsSaving(true);
    setTrialSettingsErr('');
    try {
      const resp = await fetch('/api/admin/trial-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(publicTrialConfig),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.config) {
        setTrialSettingsErr(
          data?.error || (ar ? 'فشل حفظ إعدادات النسخة التجريبية.' : 'Failed to save settings.')
        );
        return;
      }
      setPublicTrialConfig(data.config as PublicTrialConfig);
      setTrialSettingsOpen(false);
      showNotice(
        data.config.enabled
          ? ar
            ? 'تم تفعيل النسخة التجريبية الأونلاين على شاشة الدخول بنجاح.'
            : 'Public online trial enabled on login screen.'
          : ar
          ? 'تم إيقاف النسخة التجريبية الأونلاين العامة.'
          : 'Public online trial disabled.'
      );
    } catch {
      setTrialSettingsErr(ar ? 'تعذر الاتصال بالسيرفر.' : 'Network error.');
    } finally {
      setTrialSettingsSaving(false);
    }
  };

  const openExportModal = (
    target: TeacherAccount | 'custom',
    defaultFormat: 'html' | 'exe' = 'html',
    preset?: { isTrial?: boolean; licenseMode?: 'device' | 'trial-open'; days?: number }
  ) => {
    setExportTarget(target);
    setXFormat(defaultFormat);
    setXErr('');
    if (target === 'custom') {
      const presetTrial = Boolean(preset?.isTrial);
      const presetDays = preset?.days ?? (presetTrial ? 3 : 30);
      setXFullName(presetTrial ? (ar ? 'نسخة تجريبية - PPT' : 'Free Trial - PPT') : '');
      setXUsername(presetTrial ? 'trial_demo' : '');
      setXDurationMode('days');
      setXDays(presetDays);
      setXCustomDate(toDatetimeLocalValue(Date.now() + presetDays * 86400000));
      setXIsTrial(presetTrial);
      setXLicenseMode(preset?.licenseMode ?? (presetTrial ? 'trial-open' : 'device'));
      setXMaxClasses(1);
      setXMaxStudents(6);
      setXDisableBackup(true);
    } else {
      const remDays = Math.max(1, Math.ceil((target.expiresAt - Date.now()) / 86400000));
      const accTrial = Boolean(target.trial?.isTrial);
      setXFullName(target.fullName);
      setXUsername(target.username);
      setXDurationMode('days');
      setXDays(remDays);
      setXCustomDate(
        toDatetimeLocalValue(Math.max(Date.now() + 86400000, target.expiresAt))
      );
      setXIsTrial(preset?.isTrial ?? accTrial);
      setXLicenseMode(preset?.licenseMode ?? 'device');
      setXMaxClasses(target.trial?.maxClasses ?? 1);
      setXMaxStudents(target.trial?.maxStudents ?? 6);
      setXDisableBackup(target.trial?.disableBackupExport ?? true);
    }
  };

  const openActivateModal = () => {
    setActModalOpen(true);
    setActRequestCode('');
    setActErr('');
    setActResult(null);
    setActCopied(false);
  };

  const handleGenerateActivationKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const cleaned = actRequestCode.trim();
    if (!cleaned) {
      setActErr(ar ? 'الصق كود الجهاز أولاً.' : 'Paste device request code first.');
      return;
    }
    setActErr('');
    setActBusy(true);
    setActCopied(false);
    try {
      const resp = await fetch('/api/admin/activate-offline', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ requestCode: cleaned }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.activationKey) {
        setActErr(
          data?.error ||
            (ar
              ? 'كود الجهاز غير صحيح أو تالف.'
              : 'Invalid or corrupted device request code.')
        );
        setActResult(null);
        return;
      }
      setActResult(data);
    } catch {
      setActErr(ar ? 'تعذر الاتصال بالسيرفر.' : 'Network error.');
    } finally {
      setActBusy(false);
    }
  };

  const handleCopyActivationKey = async () => {
    if (!actResult?.activationKey) return;
    try {
      await navigator.clipboard.writeText(actResult.activationKey);
      setActCopied(true);
      window.setTimeout(() => setActCopied(false), 2400);
    } catch {
      showNotice(ar ? 'انسخ المفتاح يدوياً.' : 'Please copy manually.', 'error');
    }
  };

  const triggerOfflineExport = async () => {
    if (!adminToken || !exportTarget) return;

    setXErr('');
    setXBusy(true);

    try {
      const body: Record<string, unknown> = {
        accountId: exportTarget === 'custom' ? undefined : exportTarget.id,
        fullName: xFullName.trim() || (ar ? 'معلم' : 'Teacher'),
        username: xUsername.trim() || 'offline_teacher',
        licenseMode: xIsTrial ? xLicenseMode : 'device',
        trial: xIsTrial
          ? {
              isTrial: true,
              maxClasses: Math.max(1, Number(xMaxClasses) || 1),
              maxStudents: Math.max(2, Number(xMaxStudents) || 6),
              disableBackupExport: Boolean(xDisableBackup),
            }
          : undefined,
      };
      if (xDurationMode === 'date') {
        const parsed = new Date(xCustomDate).getTime();
        if (!Number.isFinite(parsed) || parsed <= Date.now()) {
          setXErr(
            ar ? 'اختر تاريخ انتهاء في المستقبل.' : 'Choose a future expiration date.'
          );
          setXBusy(false);
          return;
        }
        body.expiresAt = parsed;
      } else {
        body.durationDays = Math.max(1, Number(xDays) || 30);
      }

      if (xFormat === 'exe') {
        const resp = await fetch('/api/admin/export-offline-exe', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(body),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.dataBase64) {
          setXErr(
            data?.error ||
              (ar
                ? `فشل إنشاء ملف EXE المحمي (HTTP ${resp.status}).`
                : `Failed to build protected EXE (HTTP ${resp.status}).`)
          );
          setXBusy(false);
          return;
        }

        if (data.account) {
          setAccounts((prev) =>
            prev.map((a) => (a.id === data.account.id ? data.account : a))
          );
        }

        const binaryStr = window.atob(String(data.dataBase64).replace(/\s+/g, ''));
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }

        const downloadedName =
          data.filename ||
          (data.mode === 'exe' ? 'ClassArena_Protected.exe' : 'ClassArena_EXE_Kit.zip');
        const blob = new Blob([bytes], {
          type: data.mimeType || 'application/octet-stream',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = downloadedName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        setExportTarget(null);
        if (data.mode === 'exe') {
          showNotice(
            ar
              ? `تم تحميل برنامج التشغيل المحمي ${downloadedName} — يحفظ ملفات JSON تلقائياً في نفس مجلده`
              : `Downloaded ${downloadedName} — protected EXE with automatic same-folder JSON backups`
          );
        } else {
          showNotice(
            ar
              ? `تم تحميل حزمة بناء الـ EXE (${downloadedName}) — فك الضغط وشغّل Build_EXE.bat على ويندوز لتوليد ملف EXE واحد محمي خلال ثانية`
              : `Downloaded ${downloadedName} — unzip on Windows and run Build_EXE.bat to compile the standalone protected EXE in 1 second`
          );
        }
        return;
      }

      const resp = await fetch('/api/admin/export-offline', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(body),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.html) {
        setXErr(
          data?.error ||
            (ar ? 'فشل إنشاء الملف الأوفلاين.' : 'Failed to build offline file.')
        );
        setXBusy(false);
        return;
      }

      if (data.account) {
        setAccounts((prev) =>
          prev.map((a) => (a.id === data.account.id ? data.account : a))
        );
      }

      const downloadedName = data.filename || 'ClassArena_Offline.html';
      const blob = new Blob([data.html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = downloadedName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setExportTarget(null);
      showNotice(
        ar
          ? `تم تحميل ملف ${downloadedName} بنجاح — يعمل دون إنترنت مباشرة دون الحاجة لاتصال`
          : `Downloaded ${downloadedName} — ready to run standalone offline`
      );
    } catch {
      setXErr(ar ? 'تعذر الاتصال بالسيرفر.' : 'Network error.');
    } finally {
      setXBusy(false);
    }
  };

  const handleExportOfflineHtml = async (e: React.FormEvent) => {
    e.preventDefault();
    await triggerOfflineExport();
  };

  // ==================== HEADER BAR ====================
  const renderHeader = () => (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="h-10 flex items-center justify-center shrink-0">
            <img
              src={PPT_LOGO_URL}
              alt="PPT"
              referrerPolicy="no-referrer"
              className="h-9 w-auto max-w-[82px] object-contain logo-adaptive"
            />
          </span>
          <div className="min-w-0">
            <div className="font-display font-black text-base sm:text-xl text-[var(--text-primary)] truncate">
              {ar ? 'لوحة إدارة الحسابات' : 'PPT Admin Console'}
            </div>
            <div className="text-[11px] font-bold text-[var(--text-muted)] truncate hidden sm:block">
              {ar
                ? 'نظام مستقل لإدارة اشتراكات المعلمين وتوليد النسخ الأوفلاين المشفرة'
                : 'Standalone Teacher License & Encrypted Offline HTML Generator'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {adminToken && (
            <button
              type="button"
              onClick={openSqlModal}
              className={`h-9 px-3 rounded-lg border text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                storageMode === 'supabase' && supabaseReady
                  ? 'border-[var(--epl-emerald)]/45 bg-[var(--epl-emerald)]/12 text-[var(--epl-emerald)]'
                  : storageMode === 'supabase'
                  ? 'border-amber-500/45 bg-amber-500/12 text-amber-400'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {storageMode === 'supabase' && supabaseReady
                  ? ar
                    ? 'Supabase متصل'
                    : 'Supabase Ready'
                  : storageMode === 'supabase'
                  ? ar
                    ? 'تشغيل SQL مطلوب'
                    : 'Run Supabase SQL'
                  : ar
                  ? 'Supabase SQL'
                  : 'Supabase SQL'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setLang((p) => (p === 'ar' ? 'en' : 'ar'))}
            className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
            <span>{ar ? 'EN' : 'عربي'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label={ar ? 'تغيير المظهر' : 'Toggle theme'}
            className="h-9 w-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] inline-flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {adminToken && (
            <button
              type="button"
              onClick={() => {
                setAdminToken(null);
                setAccounts([]);
              }}
              className="h-9 px-3 rounded-lg bg-[var(--epl-crimson)] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{ar ? 'تسجيل الخروج' : 'Sign Out'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );

  // ==================== ADMIN AUTH SCREEN ====================
  if (!adminToken) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        {renderHeader()}

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <section className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[0_28px_80px_rgba(0,0,0,0.45)] overflow-hidden">
            <div className="h-1.5 w-full login-accent-stripe" />

            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-col items-center text-center">
                <div className="mb-4 flex items-center justify-center">
                  <img
                    src={APP_LOGO_URL}
                    alt="Class Arena"
                    referrerPolicy="no-referrer"
                    className="h-12 w-auto max-w-[200px] object-contain logo-adaptive"
                  />
                </div>
                <div className="w-12 h-12 rounded-xl bg-[var(--epl-plum)] text-[#00ff87] flex items-center justify-center mb-3">
                  <Shield className="w-6 h-6" />
                </div>
                <h1 className="font-display text-2xl font-black text-[var(--text-primary)]">
                  {statusLoading
                    ? ar
                      ? 'جاري تجهيز الإدارة...'
                      : 'Loading Admin Portal...'
                    : configured
                    ? ar
                      ? 'دخول لوحة الإدارة'
                      : 'Admin Console Sign In'
                    : ar
                    ? 'تعيين كلمة مرور الإدارة لأول مرة'
                    : 'First-Run Admin Setup'}
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
                  {configured
                    ? ar
                      ? 'أدخل كلمة مرور الإدارة للتحكم في حسابات المعلمين والنسخ الأوفلاين'
                      : 'Enter administrator passcode to manage teacher licenses and offline builds'
                    : ar
                    ? 'عيّن كلمة مرور سرية لحماية لوحة التحكم قبل بدء إضافة الحسابات'
                    : 'Create an administrator passcode to secure this account management portal'}
                </p>
              </div>

              {statusLoading ? (
                <div className="py-8 flex justify-center">
                  <Loader2 className="w-7 h-7 animate-spin text-[var(--epl-emerald)]" />
                </div>
              ) : (
                <form onSubmit={handleAdminAuthSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="admin-passcode"
                      className="block text-xs sm:text-sm font-bold mb-1.5"
                    >
                      {configured
                        ? ar
                          ? 'كلمة مرور الإدارة'
                          : 'Admin Passcode'
                        : ar
                        ? 'كلمة مرور الإدارة الجديدة'
                        : 'New Admin Passcode'}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                      <input
                        id="admin-passcode"
                        type={showPasscode ? 'text' : 'password'}
                        dir="ltr"
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder={ar ? '6 أحرف على الأقل' : 'Min 6 characters'}
                        className="w-full h-12 ps-10 pe-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] focus:border-[var(--epl-emerald)] outline-none text-sm font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((v) => !v)}
                        className="w-9 h-9 rounded-lg absolute top-1/2 -translate-y-1/2 end-1.5 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {showPasscode ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {!configured && !envManaged && (
                    <div>
                      <label
                        htmlFor="admin-passcode-confirm"
                        className="block text-xs sm:text-sm font-bold mb-1.5"
                      >
                        {ar ? 'تأكيد كلمة المرور' : 'Confirm Passcode'}
                      </label>
                      <input
                        id="admin-passcode-confirm"
                        type={showPasscode ? 'text' : 'password'}
                        dir="ltr"
                        value={confirmPasscode}
                        onChange={(e) => setConfirmPasscode(e.target.value)}
                        placeholder="••••••"
                        className="w-full h-12 px-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] focus:border-[var(--epl-emerald)] outline-none text-sm font-bold"
                      />
                    </div>
                  )}

                  {authError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[var(--epl-crimson)]/12 border border-[var(--epl-crimson)]/45 px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold text-[var(--epl-crimson)]"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full h-12 rounded-xl bg-[var(--epl-emerald)] text-[#14061f] font-display font-black text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 shadow-lg"
                  >
                    {authBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <KeyRound className="w-4 h-4" />
                    )}
                    <span>
                      {configured
                        ? ar
                          ? 'فتح لوحة الإدارة'
                          : 'Unlock Admin Console'
                        : ar
                        ? 'حفظ كلمة المرور والدخول'
                        : 'Save & Enter Console'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  // ==================== AUTHENTICATED ADMIN CONSOLE ====================
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {renderHeader()}

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        {bannerNotice && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-bold flex items-center justify-between gap-3 border ${
              bannerNotice.tone === 'error'
                ? 'bg-[var(--epl-crimson)]/12 border-[var(--epl-crimson)]/45 text-[var(--epl-crimson)]'
                : 'bg-[var(--epl-emerald)]/12 border-[var(--epl-emerald)]/45 text-[var(--epl-emerald)]'
            }`}
          >
            <span>{bannerNotice.message}</span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="cursor-pointer opacity-75 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {storageMode === 'supabase' && !supabaseReady && (
          <div className="rounded-xl px-4 py-3.5 bg-amber-500/12 border border-amber-500/45 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm font-bold text-amber-300">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-400" />
              <div>
                <div>
                  {ar
                    ? 'تم ربط مفاتيح Supabase، لكن جدول الحسابات غير منشأ بعد على قاعدة البيانات.'
                    : 'Supabase keys detected, but the database tables have not been created yet.'}
                </div>
                {schemaError && (
                  <div className="text-[11px] opacity-80 mt-0.5 font-mono-nums" dir="ltr">
                    {schemaError}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={openSqlModal}
              className="h-9 px-4 rounded-lg bg-amber-400 text-[#14061f] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{ar ? 'فتح كود Supabase SQL' : 'Open Supabase SQL'}</span>
            </button>
          </div>
        )}

        {/* KPI Cards Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
              <span>{ar ? 'إجمالي الحسابات' : 'Total Accounts'}</span>
              <Users className="w-4 h-4 text-[var(--text-secondary)]" />
            </div>
            <div className="mt-2 font-mono-nums text-3xl font-black text-[var(--text-primary)]">
              {kpis.total}
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
              <span>{ar ? 'حسابات نشطة' : 'Active'}</span>
              <UserCheck className="w-4 h-4 text-[var(--epl-emerald)]" />
            </div>
            <div className="mt-2 font-mono-nums text-3xl font-black text-[var(--epl-emerald)]">
              {kpis.active}
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
              <span>{ar ? 'تنتهي خلال 7 أيام' : 'Expiring ≤ 7d'}</span>
              <CalendarClock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="mt-2 font-mono-nums text-3xl font-black text-amber-400">
              {kpis.expiring}
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
              <span>{ar ? 'منتهية / موقوفة' : 'Expired / Suspended'}</span>
              <ShieldAlert className="w-4 h-4 text-[var(--epl-crimson)]" />
            </div>
            <div className="mt-2 font-mono-nums text-3xl font-black text-[var(--epl-crimson)]">
              {kpis.expiredOrSuspended}
            </div>
          </div>
        </section>

        {/* Actions & Filters Bar */}
        <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openCreateModal}
                className="h-11 px-5 rounded-xl bg-[var(--epl-emerald)] text-[#14061f] font-display font-black text-sm inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform shadow-md"
              >
                <UserPlus className="w-4 h-4" />
                <span>{ar ? 'إضافة حساب معلم' : 'Add Teacher Account'}</span>
              </button>

              <button
                type="button"
                onClick={() => openExportModal('custom', 'exe')}
                className="h-11 px-5 rounded-xl bg-gradient-to-r from-[#38003c] to-[#1e0a2e] text-white border border-[#00ff87]/50 font-display font-black text-sm inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform shadow-md"
              >
                <ShieldCheck className="w-4 h-4 text-[#00ff87]" />
                <span>
                  {ar
                    ? 'توليد برنامج EXE محمي'
                    : 'Generate Protected EXE'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openExportModal('custom', 'html')}
                className="h-11 px-5 rounded-xl bg-[var(--epl-plum)] text-white border border-white/15 font-display font-black text-sm inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform shadow-md"
              >
                <FileKey2 className="w-4 h-4 text-[#00ff87]" />
                <span>
                  {ar
                    ? 'توليد ملف HTML أوفلاين مشفر'
                    : 'Generate Encrypted Offline HTML'}
                </span>
              </button>

              <button
                type="button"
                onClick={openActivateModal}
                className="h-11 px-5 rounded-xl border-2 border-[var(--epl-emerald)]/55 bg-[var(--epl-emerald)]/12 text-[var(--epl-emerald)] font-display font-black text-sm inline-flex items-center gap-2 cursor-pointer hover:bg-[var(--epl-emerald)] hover:text-[#14061f] transition-colors"
              >
                <Cpu className="w-4 h-4" />
                <span>{ar ? 'توليد مفتاح تفعيل لجهاز' : 'Generate Device Activation Key'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  openExportModal('custom', 'exe', {
                    isTrial: true,
                    licenseMode: 'trial-open',
                    days: 3,
                  })
                }
                className="h-11 px-4 rounded-xl border border-amber-400/45 bg-amber-500/12 text-amber-300 font-display font-black text-sm inline-flex items-center gap-2 cursor-pointer hover:bg-amber-400 hover:text-[#14061f] transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>{ar ? 'نسخة تجريبية للرفع (EXE/HTML)' : 'Build Trial Package'}</span>
              </button>

              <button
                type="button"
                onClick={openTrialSettingsModal}
                className="h-11 px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer hover:border-amber-400 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>{ar ? 'التجربة المجانية للموقع' : 'Public Web Trial'}</span>
              </button>

              <button
                type="button"
                onClick={openSqlModal}
                className="h-11 px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer hover:border-[var(--epl-emerald)] transition-colors"
              >
                <Database className="w-4 h-4 text-[var(--epl-emerald)]" />
                <span>{ar ? 'كود Supabase SQL' : 'Supabase SQL'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={ar ? 'بحث بالاسم أو اسم المستخدم...' : 'Search teacher or username...'}
                  className="w-full h-10 ps-9 pe-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs sm:text-sm font-semibold outline-none focus:border-[var(--epl-emerald)]"
                />
              </div>

              <button
                type="button"
                onClick={() => adminToken && fetchAccounts(adminToken)}
                title={ar ? 'تحديث القائمة' : 'Refresh'}
                className="h-10 w-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`w-4 h-4 ${accountsLoading ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-hairline)]">
            {(
              [
                ['all', ar ? 'الكل' : 'All'],
                ['active', ar ? 'نشط' : 'Active'],
                ['expiring', ar ? 'ينتهي قريباً' : 'Expiring Soon'],
                ['expired', ar ? 'منتهي' : 'Expired'],
                ['suspended', ar ? 'موقوف' : 'Suspended'],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`h-8 px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  statusFilter === key
                    ? 'bg-[var(--epl-plum)] text-white dark:bg-[var(--epl-emerald)] dark:text-[#14061f]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Accounts List */}
        <section className="space-y-3">
          {accountsLoading && accounts.length === 0 ? (
            <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-12 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-[var(--epl-emerald)]" />
            </div>
          ) : filteredAccounts.length === 0 ? (
            <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-12 text-center space-y-3">
              <Users className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
              <p className="text-base font-bold text-[var(--text-secondary)]">
                {accounts.length === 0
                  ? ar
                    ? 'لا توجد حسابات معلمين حتى الآن. اضغط "إضافة حساب معلم" للبدء.'
                    : 'No teacher accounts yet. Click "Add Teacher Account" to begin.'
                  : ar
                  ? 'لا توجد نتائج مطابقة للبحث.'
                  : 'No matching accounts.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredAccounts.map((acc) => {
                const st = getAccountStatus(acc);
                const msLeft = acc.expiresAt - Date.now();
                const daysLeft = Math.max(0, Math.ceil(msLeft / 86400000));

                const statusBadge =
                  st === 'suspended'
                    ? {
                        label: ar ? 'موقوف' : 'Suspended',
                        cls: 'bg-[var(--epl-crimson)]/15 text-[var(--epl-crimson)] border-[var(--epl-crimson)]/40',
                      }
                    : st === 'expired'
                    ? {
                        label: ar ? 'منتهي الصلاحية' : 'Expired',
                        cls: 'bg-[var(--epl-crimson)]/15 text-[var(--epl-crimson)] border-[var(--epl-crimson)]/40',
                      }
                    : st === 'expiring'
                    ? {
                        label: ar ? `ينتهي خلال ${daysLeft} يوم` : `Expiring (${daysLeft}d)`,
                        cls: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
                      }
                    : {
                        label: ar ? `نشط · ${daysLeft} يوم` : `Active · ${daysLeft}d`,
                        cls: 'bg-[var(--epl-emerald)]/15 text-[var(--epl-emerald)] border-[var(--epl-emerald)]/40',
                      };

                return (
                  <article
                    key={acc.id}
                    className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-display text-lg font-black text-[var(--text-primary)]">
                          {acc.fullName}
                        </h3>
                        <span
                          dir="ltr"
                          className="font-mono-nums text-xs font-bold px-2.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                        >
                          @{acc.username}
                        </span>
                        <span
                          className={`text-xs font-black px-2.5 py-0.5 rounded border ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                        {acc.trial?.isTrial && (
                          <span className="text-xs font-black px-2.5 py-0.5 rounded border border-amber-400/45 bg-amber-500/12 text-amber-300 inline-flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            <span>
                              {ar
                                ? `تجريبي (${acc.trial.maxClasses} فصل · ${acc.trial.maxStudents} طلاب)`
                                : `Trial (${acc.trial.maxClasses}c · ${acc.trial.maxStudents}s)`}
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-semibold text-[var(--text-muted)]">
                        <span>
                          {ar ? 'الانتهاء:' : 'Expires:'}{' '}
                          <strong className="text-[var(--text-secondary)]" dir="ltr">
                            {formatDateTime(acc.expiresAt, lang)}
                          </strong>
                        </span>
                        <span>
                          {ar ? 'آخر دخول:' : 'Last login:'}{' '}
                          <strong className="text-[var(--text-secondary)]">
                            {formatDateTime(acc.lastLoginAt, lang)}
                          </strong>
                        </span>
                        <span>
                          {ar ? 'ملفات أوفلاين مصدّرة:' : 'Offline exports:'}{' '}
                          <strong className="font-mono-nums text-[var(--text-primary)]">
                            {acc.offlineExportsCount || 0}
                          </strong>
                        </span>
                      </div>

                      {acc.notes && (
                        <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] px-2.5 py-1 rounded inline-block">
                          {acc.notes}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickPatch(
                            acc,
                            { extendDays: 30, active: true },
                            ar
                              ? `تم تمديد اشتراك "${acc.fullName}" +30 يوم.`
                              : `Extended "${acc.fullName}" by +30 days.`
                          )
                        }
                        className="h-9 px-3 rounded-lg bg-[var(--epl-emerald)]/15 hover:bg-[var(--epl-emerald)] hover:text-[#14061f] text-[var(--epl-emerald)] border border-[var(--epl-emerald)]/35 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{ar ? '30 يوم' : '30d'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openExportModal(acc, 'exe')}
                        className="h-9 px-3 rounded-lg bg-[#1c0622] text-[#00ff87] border border-[#00ff87]/40 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#00ff87] hover:text-[#14061f] transition-colors"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{ar ? 'EXE محمي' : 'EXE'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openExportModal(acc, 'html')}
                        className="h-9 px-3 rounded-lg bg-[var(--epl-plum)] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                      >
                        <Download className="w-3.5 h-3.5 text-[#00ff87]" />
                        <span>{ar ? 'HTML أوفلاين' : 'Offline HTML'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(acc)}
                        className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{ar ? 'تعديل / مدة' : 'Edit'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleQuickPatch(
                            acc,
                            { active: !acc.active },
                            acc.active
                              ? ar
                                ? `تم إيقاف حساب "${acc.fullName}".`
                                : `Suspended "${acc.fullName}".`
                              : ar
                              ? `تم تفعيل حساب "${acc.fullName}".`
                              : `Activated "${acc.fullName}".`
                          )
                        }
                        title={acc.active ? (ar ? 'إيقاف الحساب' : 'Suspend') : ar ? 'تفعيل' : 'Activate'}
                        className={`h-9 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                          acc.active
                            ? 'border-amber-500/35 text-amber-400 hover:bg-amber-500/15'
                            : 'border-[var(--epl-emerald)]/35 text-[var(--epl-emerald)] hover:bg-[var(--epl-emerald)]/15'
                        }`}
                      >
                        {acc.active ? (
                          <>
                            <UserX className="w-3.5 h-3.5" />
                            <span>{ar ? 'إيقاف' : 'Suspend'}</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{ar ? 'تفعيل' : 'Activate'}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(acc)}
                        aria-label={ar ? `حذف ${acc.fullName}` : `Delete ${acc.fullName}`}
                        className="h-9 w-9 rounded-lg border border-[var(--epl-crimson)]/35 text-[var(--epl-crimson)] hover:bg-[var(--epl-crimson)] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* ==================== CREATE ACCOUNT MODAL ==================== */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[var(--border-hairline)]">
              <h2 className="font-display text-xl font-black">
                {ar ? 'إضافة حساب معلم جديد' : 'Add Teacher Account'}
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-9 h-9 rounded-lg hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {ar ? 'اسم المعلم بالكامل' : 'Teacher Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={cFullName}
                  onChange={(e) => setCFullName(e.target.value)}
                  placeholder={ar ? 'مثال: أ. محمد صلاح' : 'e.g. Mr. Mohamed Salah'}
                  className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1.5">
                    {ar ? 'اسم المستخدم (إنجليزي)' : 'Username'}
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={cUsername}
                    onChange={(e) => setCUsername(e.target.value)}
                    placeholder="mohamed_salah"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1.5">
                    {ar ? 'كلمة المرور' : 'Password'}
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={cPassword}
                    onChange={(e) => setCPassword(e.target.value)}
                    placeholder="Min 4 chars"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold">
                    {ar ? 'تحديد مدة الصلاحية' : 'Subscription Validity'}
                  </span>
                  <div className="inline-flex rounded-lg bg-[var(--bg-elevated)] p-0.5 border border-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() => setCDurationMode('days')}
                      className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                        cDurationMode === 'days'
                          ? 'bg-[var(--epl-emerald)] text-[#14061f]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {ar ? 'عدد أيام' : 'Days'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCDurationMode('date')}
                      className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                        cDurationMode === 'date'
                          ? 'bg-[var(--epl-emerald)] text-[#14061f]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {ar ? 'تاريخ محدد' : 'Exact Date'}
                    </button>
                  </div>
                </div>

                {cDurationMode === 'days' ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {[7, 30, 90, 180, 365].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setCDays(d)}
                          className={`h-8 px-3 rounded-lg font-mono-nums text-xs font-black cursor-pointer ${
                            cDays === d
                              ? 'bg-[var(--epl-emerald)] text-[#14061f]'
                              : 'bg-[var(--bg-elevated)] border border-[var(--border-hairline)]'
                          }`}
                        >
                          {d} {ar ? 'يوم' : 'd'}
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={cDays}
                      onChange={(e) => setCDays(Number(e.target.value))}
                      className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                    />
                  </div>
                ) : (
                  <input
                    type="datetime-local"
                    dir="ltr"
                    value={cCustomDate}
                    onChange={(e) => setCCustomDate(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {ar ? 'ملاحظات (اختياري)' : 'Notes (Optional)'}
                </label>
                <input
                  type="text"
                  value={cNotes}
                  onChange={(e) => setCNotes(e.target.value)}
                  placeholder={ar ? 'المدرسة / المادة / رقم التواصل...' : 'School, phone, notes...'}
                  className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm"
                />
              </div>

              <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3.5 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cIsTrial}
                    onChange={(e) => setCIsTrial(e.target.checked)}
                    className="w-4 h-4 accent-amber-400"
                  />
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>{ar ? 'حساب تجريبي مقيد (Free Trial)' : 'Restricted Trial Account'}</span>
                </label>
                {cIsTrial && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {ar ? 'أقصى عدد فصول' : 'Max Classes'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={cMaxClasses}
                        onChange={(e) => setCMaxClasses(Number(e.target.value))}
                        className="w-full h-9 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {ar ? 'أقصى عدد طلاب/فصل' : 'Max Students/Class'}
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={60}
                        value={cMaxStudents}
                        onChange={(e) => setCMaxStudents(Number(e.target.value))}
                        className="w-full h-9 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                      />
                    </div>
                    <label className="col-span-2 flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cDisableBackup}
                        onChange={(e) => setCDisableBackup(e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                      <span>
                        {ar
                          ? 'منع تصدير واستيراد JSON والنسخ الاحتياطي التلقائي'
                          : 'Disable JSON backup export/import'}
                      </span>
                    </label>
                  </div>
                )}
              </div>

              {cErr && <p className="text-xs font-bold text-[var(--epl-crimson)]">{cErr}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-11 px-4 rounded-xl border border-[var(--border-hairline)] text-sm font-bold cursor-pointer"
                >
                  {ar ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={cBusy}
                  className="h-11 px-6 rounded-xl bg-[var(--epl-emerald)] text-[#14061f] text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {cBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{ar ? 'إنشاء الحساب' : 'Create Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== EDIT / EXTEND MODAL ==================== */}
      {editingAccount && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingAccount(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[var(--border-hairline)]">
              <h2 className="font-display text-xl font-black">
                {ar ? `تعديل حساب: ${editingAccount.fullName}` : `Edit: ${editingAccount.fullName}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="w-9 h-9 rounded-lg hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {ar ? 'اسم المعلم' : 'Teacher Name'}
                </label>
                <input
                  type="text"
                  required
                  value={eFullName}
                  onChange={(e) => setEFullName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {ar ? 'تاريخ ووقت انتهاء الصلاحية' : 'Expiration Date & Time'}
                </label>
                <input
                  type="datetime-local"
                  dir="ltr"
                  value={eExpiryDate}
                  onChange={(e) => setEExpiryDate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[7, 30, 90, 365].map((addD) => (
                    <button
                      key={addD}
                      type="button"
                      onClick={() => {
                        const base = Math.max(Date.now(), new Date(eExpiryDate).getTime() || Date.now());
                        setEExpiryDate(toDatetimeLocalValue(base + addD * 86400000));
                      }}
                      className="h-7 px-2.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-nums text-xs font-bold hover:border-[var(--epl-emerald)] cursor-pointer"
                    >
                      +{addD} {ar ? 'يوم' : 'd'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {ar ? 'تعيين كلمة مرور جديدة (اختياري)' : 'Reset Password (Optional)'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={eNewPassword}
                  onChange={(e) => setENewPassword(e.target.value)}
                  placeholder={ar ? 'اتركه فارغاً للإبقاء على الحالية' : 'Leave empty to keep current'}
                  className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {ar ? 'ملاحظات' : 'Notes'}
                </label>
                <input
                  type="text"
                  value={eNotes}
                  onChange={(e) => setENotes(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm"
                />
              </div>

              <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3.5 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eIsTrial}
                    onChange={(e) => setEIsTrial(e.target.checked)}
                    className="w-4 h-4 accent-amber-400"
                  />
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>{ar ? 'حساب تجريبي مقيد (Free Trial)' : 'Restricted Trial Account'}</span>
                </label>
                {eIsTrial && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {ar ? 'أقصى عدد فصول' : 'Max Classes'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={eMaxClasses}
                        onChange={(e) => setEMaxClasses(Number(e.target.value))}
                        className="w-full h-9 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {ar ? 'أقصى عدد طلاب/فصل' : 'Max Students/Class'}
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={60}
                        value={eMaxStudents}
                        onChange={(e) => setEMaxStudents(Number(e.target.value))}
                        className="w-full h-9 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                      />
                    </div>
                    <label className="col-span-2 flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={eDisableBackup}
                        onChange={(e) => setEDisableBackup(e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                      <span>
                        {ar
                          ? 'منع تصدير واستيراد JSON والنسخ الاحتياطي التلقائي'
                          : 'Disable JSON backup export/import'}
                      </span>
                    </label>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2.5 text-sm font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={eActive}
                  onChange={(e) => setEActive(e.target.checked)}
                  className="w-4 h-4 accent-[#00ff87]"
                />
                <span>{ar ? 'الحساب مفعّل' : 'Account Active'}</span>
              </label>

              {eErr && <p className="text-xs font-bold text-[var(--epl-crimson)]">{eErr}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="h-11 px-4 rounded-xl border border-[var(--border-hairline)] text-sm font-bold cursor-pointer"
                >
                  {ar ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={eBusy}
                  className="h-11 px-6 rounded-xl bg-[var(--epl-emerald)] text-[#14061f] text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {eBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{ar ? 'حفظ التغييرات' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== EXPORT ENCRYPTED OFFLINE HTML / EXE MODAL ==================== */}
      {exportTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setExportTarget(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--epl-emerald)] p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-2.5">
                {xFormat === 'exe' ? (
                  <ShieldCheck className="w-5 h-5 text-[var(--epl-emerald)]" />
                ) : (
                  <FileKey2 className="w-5 h-5 text-[var(--epl-emerald)]" />
                )}
                <h2 className="font-display text-lg sm:text-xl font-black">
                  {xFormat === 'exe'
                    ? ar
                      ? 'توليد برنامج Windows EXE محمي ومؤقت'
                      : 'Generate Protected Windows EXE'
                    : ar
                    ? 'توليد ملف HTML أوفلاين مشفر ومؤقت'
                    : 'Generate Encrypted Offline HTML'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setExportTarget(null)}
                className="w-9 h-9 rounded-lg hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Format Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] mb-4">
              <button
                type="button"
                onClick={() => {
                  setXFormat('exe');
                  setXErr('');
                }}
                className={`h-10 px-3 rounded-lg text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  xFormat === 'exe'
                    ? 'bg-[var(--epl-emerald)] text-[#14061f] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Monitor className="w-4 h-4" />
                <span>{ar ? 'برنامج EXE محمي' : 'Protected EXE'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setXFormat('html');
                  setXErr('');
                }}
                className={`h-10 px-3 rounded-lg text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  xFormat === 'html'
                    ? 'bg-[var(--epl-plum)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <FileKey2 className="w-4 h-4" />
                <span>{ar ? 'ملف HTML مشفر' : 'Encrypted HTML'}</span>
              </button>
            </div>

            <p className="text-xs font-semibold text-[var(--text-secondary)] mb-4 leading-relaxed">
              {xFormat === 'exe'
                ? ar
                  ? 'يُدمج البرنامج المشفر داخل ملف تنفيذي Windows EXE مغلق المصدر (بدون ملف HTML مكشوف على القرص)، مربوط ببصمة الجهاز من الريجستري (MachineGuid) مع نافذة تطبيق معزولة وحفظ تلقائي مباشر لملفات JSON في نفس مجلد الـ EXE.'
                  : 'Embeds the AES-256 encrypted app inside a compiled Windows EXE binary (no raw HTML file on disk), cryptographically bound to Windows MachineGuid, running in an isolated desktop app window with automatic same-folder JSON backup.'
                : ar
                ? 'سيتم تشفير التطبيق بالكامل (AES-256 + HMAC) داخل ملف HTML واحد يعمل بدون إنترنت نهائياً، ويربط بجهاز المعلم فقط عبر كود الجهاز ومفتاح التفعيل، وينغلق تلقائياً عند انتهاء المدة المحددة.'
                : 'Packages the entire platform into a single AES-256 encrypted standalone HTML file locked to the teacher’s specific device via Device Code & Activation Key, expiring automatically on the target date.'}
            </p>

            <form onSubmit={handleExportOfflineHtml} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1.5">
                    {ar ? 'اسم المعلم على النسخة' : 'Teacher Label'}
                  </label>
                  <input
                    type="text"
                    required
                    value={xFullName}
                    onChange={(e) => setXFullName(e.target.value)}
                    placeholder={ar ? 'أ. أحمد علي' : 'Mr. Ahmed'}
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1.5">
                    {ar ? 'معرّف المستخدم' : 'Username Tag'}
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={xUsername}
                    onChange={(e) => setXUsername(e.target.value)}
                    placeholder="teacher_01"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                  />
                </div>
              </div>

              {xFormat === 'exe' ? (
                <div className="rounded-xl bg-[var(--epl-emerald)]/10 border border-[var(--epl-emerald)]/35 px-3.5 py-2.5 text-xs font-bold text-[var(--epl-emerald)] flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {canCompileExeDirectly
                      ? ar
                        ? 'السيرفر يعمل على ويندوز: سيتم بناء وتحميل ملف .exe النهائي مباشرة. أي فصل جديد أو تعديل يُحفظ تلقائياً في ملف JSON داخل نفس مجلد الـ EXE دون أي إعداد.'
                        : 'Server is running on Windows: the compiled .exe binary will download directly. Classes and edits auto-save directly as JSON files in the EXE folder.'
                      : ar
                      ? 'بما أن السيرفر يعمل على سحابة Linux: سيتم تحميل حزمة صغيرة مضغوطة (.zip) — فك الضغط وشغّل Build_EXE.bat مرة واحدة على أي ويندوز 10/11 ليخرج لك ملف .exe واحد محمي بالكامل، ثم احذف مجلد البناء واحتفظ بالـ EXE فقط (يحفظ JSON في نفس مجلده تلقائياً).'
                      : 'Because the preview server runs on Linux Cloud: downloads a lightweight .zip kit — extract on Windows 10/11 and double-click Build_EXE.bat to compile the single protected .exe in 1 second (auto-saves JSON backups in the same folder).'}
                  </span>
                </div>
              ) : (
                <div className="rounded-xl bg-[var(--epl-emerald)]/10 border border-[var(--epl-emerald)]/35 px-3.5 py-2.5 text-xs font-bold text-[var(--epl-emerald)] flex items-start gap-2">
                  <Cpu className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {ar
                      ? 'ملف HTML مستقل يعمل مباشرة دون فك ضغط أو ملفات إضافية — يحفظ الفصول والدرجات والواجهة والفصول المحذوفة تلقائياً داخل البرنامج مع إمكانية تنزيل واستعادة ملف JSON باسم مخصص.'
                      : 'Standalone encrypted HTML file — works directly without extra files, auto-saving classes, scores, layout choices, and recoverable deleted classes with custom-named JSON export/import.'}
                  </span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold">
                    {ar ? 'مدة تشغيل النسخة الأوفلاين' : 'Offline License Duration'}
                  </span>
                  <div className="inline-flex rounded-lg bg-[var(--bg-elevated)] p-0.5 border border-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() => setXDurationMode('days')}
                      className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                        xDurationMode === 'days'
                          ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {ar ? 'عدد أيام' : 'Days'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setXDurationMode('date')}
                      className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                        xDurationMode === 'date'
                          ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {ar ? 'تاريخ انتهاء' : 'Exact Date'}
                    </button>
                  </div>
                </div>

                {xDurationMode === 'days' ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {[7, 14, 30, 90, 180, 365].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setXDays(d)}
                          className={`h-8 px-3 rounded-lg font-mono-nums text-xs font-black cursor-pointer ${
                            xDays === d
                              ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                              : 'bg-[var(--bg-elevated)] border border-[var(--border-hairline)]'
                          }`}
                        >
                          {d} {ar ? 'يوم' : 'd'}
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={xDays}
                      onChange={(e) => setXDays(Number(e.target.value))}
                      className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                    />
                  </div>
                ) : (
                  <input
                    type="datetime-local"
                    dir="ltr"
                    value={xCustomDate}
                    onChange={(e) => setXCustomDate(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                  />
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold">
                    {ar ? 'نوع الإصدار' : 'Package Edition'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => {
                      setXIsTrial(false);
                      setXLicenseMode('device');
                    }}
                    className={`h-9 px-3 rounded-lg text-xs font-black cursor-pointer transition-colors ${
                      !xIsTrial
                        ? 'bg-[var(--epl-emerald)] text-[#14061f]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {ar ? 'نسخة كاملة (Full)' : 'Full Edition'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setXIsTrial(true);
                      if (xDays === 30 && exportTarget === 'custom') setXDays(3);
                    }}
                    className={`h-9 px-3 rounded-lg text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      xIsTrial
                        ? 'bg-amber-400 text-[#14061f]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{ar ? 'نسخة تجريبية مقيدة' : 'Restricted Trial'}</span>
                  </button>
                </div>

                {xIsTrial && (
                  <div className="mt-3 rounded-xl bg-amber-500/8 border border-amber-400/35 p-3.5 space-y-3">
                    <div>
                      <span className="block text-[11px] font-black text-amber-300 mb-1.5">
                        {ar ? 'طريقة الحماية والتشغيل للتجربة' : 'Trial Launch & Anti-Theft Mode'}
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setXLicenseMode('trial-open')}
                          className={`p-2.5 rounded-lg border text-start text-xs font-bold cursor-pointer ${
                            xLicenseMode === 'trial-open'
                              ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <div className="font-black">
                            {ar ? 'تفتح فوراً للرفع العام' : 'Open Public Trial'}
                          </div>
                          <div className="text-[10px] opacity-80 mt-0.5">
                            {ar
                              ? 'تُبنى بحزمة مقصوصة بدون تصدير ولا مفتاح جهاز'
                              : 'Stripped bundle, runs immediately'}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setXLicenseMode('device')}
                          className={`p-2.5 rounded-lg border text-start text-xs font-bold cursor-pointer ${
                            xLicenseMode === 'device'
                              ? 'border-[var(--epl-emerald)] bg-[var(--epl-emerald)]/15 text-[var(--epl-emerald)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <div className="font-black">
                            {ar ? 'مربوطة بجهاز معين' : 'Device-Locked Trial'}
                          </div>
                          <div className="text-[10px] opacity-80 mt-0.5">
                            {ar
                              ? 'تحتاج كود جهاز ومفتاح تفعيل منك'
                              : 'Requires Device Activation Key'}
                          </div>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold mb-1">
                          {ar ? 'أقصى عدد فصول' : 'Max Classes'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={xMaxClasses}
                          onChange={(e) => setXMaxClasses(Number(e.target.value))}
                          className="w-full h-9 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold mb-1">
                          {ar ? 'أقصى طلاب/فصل' : 'Max Students/Class'}
                        </label>
                        <input
                          type="number"
                          min={2}
                          max={60}
                          value={xMaxStudents}
                          onChange={(e) => setXMaxStudents(Number(e.target.value))}
                          className="w-full h-9 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={xDisableBackup}
                        onChange={(e) => setXDisableBackup(e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                      <span>
                        {ar
                          ? 'إزالة وحظر تصدير/استيراد JSON من النسخة التجريبية'
                          : 'Strip & block JSON backup export/import'}
                      </span>
                    </label>
                  </div>
                )}
              </div>

              {xErr && <p className="text-xs font-bold text-[var(--epl-crimson)]">{xErr}</p>}

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExportTarget(null)}
                  className="h-11 px-4 rounded-xl border border-[var(--border-hairline)] text-sm font-bold cursor-pointer"
                >
                  {ar ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={xBusy}
                  className="h-11 px-5 rounded-xl bg-[var(--epl-emerald)] text-[#14061f] text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {xBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : xFormat === 'exe' ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {xBusy
                      ? ar
                        ? 'جاري التشفير والتجهيز...'
                        : 'Encrypting...'
                      : xFormat === 'exe'
                      ? canCompileExeDirectly
                        ? ar
                          ? 'تشفير وتوليد ملف EXE المحمي'
                          : 'Encrypt & Build Protected EXE'
                        : ar
                        ? 'تجهيز وتحميل حزمة بناء EXE'
                        : 'Encrypt & Download EXE Builder Kit'
                      : ar
                      ? 'تشفير وتحميل ملف HTML الأوفلاين'
                      : 'Encrypt & Download Offline HTML'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== DELETE CONFIRMATION MODAL ==================== */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--epl-crimson)] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-lg font-black text-[var(--epl-crimson)]">
              {ar ? 'تأكيد حذف الحساب' : 'Confirm Account Deletion'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              {ar
                ? `هل أنت متأكد من حذف حساب "${deleteTarget.fullName}" (@${deleteTarget.username}) نهائياً؟`
                : `Are you sure you want to permanently delete "${deleteTarget.fullName}" (@${deleteTarget.username})?`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-10 px-4 rounded-xl border border-[var(--border-hairline)] text-sm font-bold cursor-pointer"
              >
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="h-10 px-5 rounded-xl bg-[var(--epl-crimson)] text-white text-sm font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {deleteBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{ar ? 'حذف نهائي' : 'Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ==================== SUPABASE SQL SCHEMA MODAL ==================== */}
      {sqlModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSqlModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 shadow-2xl max-h-[90vh] flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-[var(--epl-emerald)]" />
                <h2 className="font-display text-lg sm:text-xl font-black">
                  {ar ? 'ربط قاعدة بيانات Supabase (SQL)' : 'Supabase PostgreSQL Setup (SQL)'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSqlModalOpen(false)}
                className="w-9 h-9 rounded-lg hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className={`rounded-xl px-4 py-3 border text-xs sm:text-sm font-bold flex flex-wrap items-center justify-between gap-2 ${
                storageMode === 'supabase' && supabaseReady
                  ? 'bg-[var(--epl-emerald)]/12 border-[var(--epl-emerald)]/40 text-[var(--epl-emerald)]'
                  : storageMode === 'supabase'
                  ? 'bg-amber-500/12 border-amber-500/40 text-amber-400'
                  : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
              }`}
            >
              <span>
                {storageMode === 'supabase' && supabaseReady
                  ? ar
                    ? 'الحالة: متصل بقاعدة بيانات Supabase بنجاح.'
                    : 'Status: Connected to Supabase PostgreSQL.'
                  : storageMode === 'supabase'
                  ? ar
                    ? 'الحالة: المفاتيح مضافة — انسخ كود SQL بالأسفل وشغّله داخل Supabase SQL Editor.'
                    : 'Status: Env keys found — run the SQL below in Supabase SQL Editor.'
                  : ar
                  ? 'الحالة: التخزين المحلي نشط حالياً. أضف SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY في ملف .env أو الإعدادات للربط بـ Supabase.'
                  : 'Status: Using local JSON store. Add SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY to connect Supabase.'}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await loadStatus();
                  if (adminToken) await fetchAccounts(adminToken);
                }}
                className="h-8 px-3 rounded-lg border border-current/30 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
                <span>{ar ? 'فحص الاتصال' : 'Re-check'}</span>
              </button>
            </div>

            <ol className="text-xs font-semibold text-[var(--text-secondary)] space-y-1 list-decimal list-inside leading-relaxed">
              <li>
                {ar
                  ? 'افتح مشروعك في Supabase → SQL Editor → New query، والصق الكود التالي ثم اضغط Run.'
                  : 'Open your Supabase project → SQL Editor → New query, paste this SQL, and click Run.'}
              </li>
              <li>
                {ar
                  ? 'أضف SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY (من Project Settings → API) في ملف .env أو Secrets.'
                  : 'Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (from Project Settings → API) to .env or Secrets.'}
              </li>
            </ol>

            <div className="relative flex-1 min-h-[220px] max-h-[380px] overflow-auto rounded-xl bg-[#0b0412] border border-white/15 p-4">
              {sqlLoading ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#00ff87]" />
                </div>
              ) : (
                <pre
                  dir="ltr"
                  className="text-xs leading-relaxed font-mono-nums text-[#d8f8e8] whitespace-pre-wrap break-words"
                >
                  {sqlText || '-- SQL schema unavailable'}
                </pre>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleDownloadSql}
                disabled={!sqlText}
                className="h-10 px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{ar ? 'تحميل supabase_schema.sql' : 'Download schema.sql'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopySql}
                disabled={!sqlText}
                className="h-10 px-5 rounded-xl bg-[var(--epl-emerald)] text-[#14061f] text-xs sm:text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {sqlCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>
                  {sqlCopied
                    ? ar
                      ? 'تم النسخ!'
                      : 'Copied!'
                    : ar
                    ? 'نسخ كود SQL'
                    : 'Copy SQL'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ==================== DEVICE ACTIVATION KEY MODAL ==================== */}
      {actModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--epl-emerald)] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-5 h-5 text-[var(--epl-emerald)]" />
                <h2 className="font-display text-lg sm:text-xl font-black">
                  {ar
                    ? 'توليد مفتاح تفعيل خاص بجهاز المعلم'
                    : 'Generate Device-Bound Activation Key'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActModalOpen(false)}
                className="w-9 h-9 rounded-lg hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs font-semibold text-[var(--text-secondary)] leading-relaxed">
              {ar
                ? 'اطلب من المعلم قراءة أو نسخ "كود الجهاز" القصير الظاهر له عند فتح الملف الأوفلاين وإرساله لك، ثم اكتبه أو الصقه هنا لاستخراج مفتاح التفعيل.'
                : 'Enter the short 16-character Device Code shown on the teacher’s offline file to generate a machine-locked Activation Key.'}
            </p>

            <form onSubmit={handleGenerateActivationKey} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {ar ? 'كود الجهاز المرسل من المعلم (16 حرف ورقم)' : 'Teacher Device Code (16 chars)'}
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={actRequestCode}
                  onChange={(e) => setActRequestCode(e.target.value.toUpperCase())}
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  className="w-full h-12 px-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-base tracking-widest text-center uppercase font-mono-nums font-black focus:border-[var(--epl-emerald)] outline-none"
                />
              </div>

              {actErr && (
                <div className="rounded-xl bg-[var(--epl-crimson)]/12 border border-[var(--epl-crimson)]/45 px-3.5 py-2.5 text-xs font-bold text-[var(--epl-crimson)]">
                  {actErr}
                </div>
              )}

              <button
                type="submit"
                disabled={actBusy}
                className="w-full h-11 rounded-xl bg-[var(--epl-emerald)] text-[#14061f] font-display font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {actBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                <span>{ar ? 'استخراج مفتاح التفعيل' : 'Generate Activation Key'}</span>
              </button>
            </form>

            {actResult && (
              <div className="rounded-xl bg-[#0b0412] border border-[var(--epl-emerald)]/45 p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {actResult.meta?.fullName && (
                    <div>
                      <span className="text-white/55 block">{ar ? 'المعلم' : 'Teacher'}</span>
                      <strong className="text-white">
                        {actResult.meta.fullName} (@{actResult.meta.username})
                      </strong>
                    </div>
                  )}
                  <div>
                    <span className="text-white/55 block">{ar ? 'معرّف الجهاز' : 'Device ID'}</span>
                    <strong className="font-mono-nums text-[#00ff87]" dir="ltr">
                      {actResult.deviceTagHex}
                    </strong>
                  </div>
                  <div>
                    <span className="text-white/55 block">{ar ? 'تاريخ الانتهاء' : 'Expires'}</span>
                    <strong className="font-mono-nums text-white" dir="ltr">
                      {formatDateTime(actResult.expiresAt, lang)}
                    </strong>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#00ff87]">
                      {ar ? 'مفتاح التفعيل (أرسله للمعلم)' : 'Activation Key (Send to Teacher)'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyActivationKey}
                      className="h-8 px-3 rounded-lg bg-[#00ff87] text-[#14061f] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {actCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{actCopied ? (ar ? 'تم النسخ!' : 'Copied!') : ar ? 'نسخ المفتاح' : 'Copy Key'}</span>
                    </button>
                  </div>
                  <div
                    dir="ltr"
                    className="rounded-lg bg-black/55 border border-white/15 p-3.5 font-mono-nums text-base sm:text-lg font-black tracking-widest text-center text-white select-all"
                  >
                    {actResult.activationKey}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== PUBLIC WEB TRIAL SETTINGS MODAL ==================== */}
      {trialSettingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTrialSettingsOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] border-2 border-amber-400/60 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <h2 className="font-display text-lg sm:text-xl font-black">
                  {ar ? 'إعدادات النسخة التجريبية للموقع (أونلاين)' : 'Public Web Trial Settings'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTrialSettingsOpen(false)}
                className="w-9 h-9 rounded-lg hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {trialSettingsLoading ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
              </div>
            ) : (
              <form onSubmit={handleSavePublicTrial} className="space-y-4">
                <div className="rounded-xl bg-[var(--epl-emerald)]/10 border border-[var(--epl-emerald)]/35 p-3.5 text-xs font-bold text-[var(--text-primary)] leading-relaxed">
                  {ar
                    ? 'الأكثر أماناً ضد سرقة البرنامج: عند التفعيل يظهر زر "ابدأ التجربة المجانية" على شاشة الدخول. الزوار يجربون المنصة على السيرفر بحدود مقيدة بدون تحميل ملفات أو الوصول لكود التشفير أو لوحة الإدارة.'
                    : 'Strongest anti-theft option: visitors test the app live via server-issued trial JWTs with strict caps — zero offline HTML/source download.'}
                </div>

                <label className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3.5 cursor-pointer">
                  <span className="text-sm font-black">
                    {ar
                      ? 'تفعيل زر التجربة المجانية على شاشة تسجيل الدخول'
                      : 'Enable Free Trial button on login gate'}
                  </span>
                  <input
                    type="checkbox"
                    checked={publicTrialConfig.enabled}
                    onChange={(e) =>
                      setPublicTrialConfig((p) => ({ ...p, enabled: e.target.checked }))
                    }
                    className="w-5 h-5 accent-amber-400 shrink-0"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {ar ? 'مدة الجلسة (بالساعات)' : 'Duration (hours)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={publicTrialConfig.durationHours}
                      onChange={(e) =>
                        setPublicTrialConfig((p) => ({
                          ...p,
                          durationHours: Math.max(1, Number(e.target.value) || 24),
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {ar ? 'أقصى عدد فصول' : 'Max Classes'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={publicTrialConfig.maxClasses}
                      onChange={(e) =>
                        setPublicTrialConfig((p) => ({
                          ...p,
                          maxClasses: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {ar ? 'أقصى طلاب/فصل' : 'Max Students'}
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={publicTrialConfig.maxStudents}
                      onChange={(e) =>
                        setPublicTrialConfig((p) => ({
                          ...p,
                          maxStudents: Math.max(2, Number(e.target.value) || 6),
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-mono-nums font-bold"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publicTrialConfig.disableBackupExport}
                    onChange={(e) =>
                      setPublicTrialConfig((p) => ({
                        ...p,
                        disableBackupExport: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-amber-400"
                  />
                  <span>
                    {ar
                      ? 'منع تصدير واستيراد ملفات JSON في النسخة التجريبية'
                      : 'Disable JSON backup export/import in trial mode'}
                  </span>
                </label>

                {trialSettingsErr && (
                  <p className="text-xs font-bold text-[var(--epl-crimson)]">{trialSettingsErr}</p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setTrialSettingsOpen(false)}
                    className="h-10 px-4 rounded-xl border border-[var(--border-hairline)] text-sm font-bold cursor-pointer"
                  >
                    {ar ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={trialSettingsSaving}
                    className="h-10 px-5 rounded-xl bg-amber-400 text-[#14061f] text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {trialSettingsSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{ar ? 'حفظ الإعدادات' : 'Save Settings'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
