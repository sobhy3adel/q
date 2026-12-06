import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  CheckCircle2,
  Lock,
  LogOut,
  Moon,
  Save,
  Sparkles,
  Sun,
} from 'lucide-react';
import { TAB_ITEMS, TopBar } from './components/TopBar';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { NewsTicker } from './components/NewsTicker';
import { PointsBoard } from './components/PointsBoard';
import { StandingsTable } from './components/StandingsTable';
import { LiveMatchArena } from './components/LiveMatchArena';
import { RandomDrawStage } from './components/RandomDrawStage';
import { NewsAndClassesView } from './components/NewsAndClassesView';
import { BroadcastSpotlight } from './components/BroadcastSpotlight';
import { SplashIntro } from './components/SplashIntro';
import { ActivityTimerOverlay, TimerViewMode } from './components/ActivityTimerOverlay';
import { TeacherLoginGate } from './components/TeacherLoginGate';
import { ClubCrest } from './components/ClubCrest';
import { StudentStatementModal } from './components/StudentStatementModal';
import {
  AddStudentsModal,
  BackupCenterModal,
  CreateClassModal,
  EditClassModal,
  EditStudentModal,
  HelpModal,
  PasswordPromptModal,
  TrialUpgradeModal,
  TrialUpgradeReason,
} from './components/Modals';
import {
  ClassRoom,
  ColorMode,
  CompetitionImpact,
  DeletedClassRecord,
  EditableCategory,
  Language,
  MatchOutcome,
  MatchRecord,
  NewsItem,
  PointHistoryEntry,
  PointHistorySource,
  Student,
  StudentProgressDelta,
  TabId,
  UiStyleId,
  UndoAction,
} from './types/league';
import { OfflineLicensePayload, TeacherSession, TrialLimits } from './types/auth';
import {
  buildSpotlightCandidates,
  calculateTotalPoints,
  createDemoClass,
  hydrateClass,
  hydrateStudent,
  sortStandings,
  SpotlightData,
} from './utils/leagueHelpers';
import {
  APP_LOGO_URL,
  formatPointsCount,
  formatRelativeTime,
  getCategoryLabel,
  getStrings,
  PPT_LOGO_URL,
} from './utils/i18n';
import { soundEngine } from './utils/sound';
import { launchCelebrationConfetti } from './utils/confetti';
import {
  beaconSameFolderBackup,
  canPickBackupFile,
  clearSavedBackupHandle,
  DEFAULT_BACKUP_BASENAME,
  FileSystemFileHandleLike,
  getLocalSnapshotUpdatedAt,
  isLegacyPerUserBackupName,
  loadSavedBackupHandle,
  loadSavedSnapshot,
  markLocalSnapshotUpdatedAt,
  normalizeBackupName,
  OfflineBackupSnapshot,
  persistOfflineSnapshotSilently,
  pickAndSaveBackupHandle,
  probeSameFolderBackup,
  purgeAllLegacyBackupHandles,
  sanitizeBackupName,
  toBackupFilename,
} from './utils/offlineBackup';
import { readDomEnvelope } from './utils/offlineIntegrity';

const STORAGE_KEY_CLASSES = 'classroomPointsClasses';
const STORAGE_KEY_DELETED_CLASSES = 'pptLeagueDeletedClasses';
const STORAGE_KEY_ACTIVE_ID = 'pptLeagueActiveClassId';
const STORAGE_KEY_THEME = 'pptLeagueTheme';
const STORAGE_KEY_UI_STYLE = 'pptLeagueUiStyle';
const STORAGE_KEY_COLOR_MODE = 'pptLeagueColorMode';
const STORAGE_KEY_BACKUP_NAME = 'pptLeagueBackupName';
const STORAGE_KEY_LANG = 'pptLeagueLang';
const STORAGE_KEY_AUTO_SPOTLIGHT = 'pptLeagueAutoSpotlight';

function parseSavedUiStyle(savedUi: string | null, legacyTheme: string | null): UiStyleId {
  if (savedUi === 'broadcast' || savedUi === 'classic' || savedUi === 'ps5' || savedUi === 'command') {
    return savedUi;
  }
  if (legacyTheme === 'classic') return 'classic';
  if (legacyTheme === 'ps5') return 'ps5';
  return 'broadcast';
}

function parseSavedColorMode(savedMode: string | null, legacyTheme: string | null): ColorMode {
  if (savedMode === 'light' || savedMode === 'dark') return savedMode;
  if (legacyTheme === 'light' || legacyTheme === 'classic') return 'light';
  return 'dark';
}

function hydrateDeletedClassRecord(raw: unknown, idx: number): DeletedClassRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Partial<DeletedClassRecord> & Partial<ClassRoom>;
  const rawClass = rec.classRoom && typeof rec.classRoom === 'object' ? rec.classRoom : rec;
  const classRoom = hydrateClass(rawClass as Partial<ClassRoom>, idx);
  return {
    id: typeof rec.id === 'string' && rec.id ? rec.id : classRoom.id,
    deletedAt:
      typeof rec.deletedAt === 'string' && rec.deletedAt ? rec.deletedAt : new Date().toISOString(),
    classRoom,
  };
}
const SPOTLIGHT_DURATION_MS = 7000;
const SPOTLIGHT_INTERVAL_MS = 28000;
const OFFLINE_BACKUP_INTERVAL_MS = 5000;
const OFFLINE_BACKUP_DEBOUNCE_MS = 350;

export interface OvertakeEvent {
  studentId: string;
  studentName: string;
  newRank: number;
  passedNames: string[];
  timestamp: number;
}

export interface AppProps {
  isOfflineBundle?: boolean;
  offlineLicense?: OfflineLicensePayload;
  offlineTampered?: boolean;
}

export default function App({
  isOfflineBundle = false,
  offlineLicense,
  offlineTampered = false,
}: AppProps = {}) {
  const [teacherSession, setTeacherSession] = useState<TeacherSession | null>(() => {
    if (isOfflineBundle) return null;
    try {
      const raw = sessionStorage.getItem('pptTeacherSession');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as TeacherSession;
      if (parsed?.token && parsed?.teacher && Date.now() <= parsed.teacher.expiresAt) {
        return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<boolean>(false);
  const [offlineRuntimeTampered, setOfflineRuntimeTampered] = useState<boolean>(
    Boolean(isOfflineBundle && (offlineTampered || !offlineLicense))
  );
  const [offlineExpiredLock, setOfflineExpiredLock] = useState<boolean>(() => {
    if (!isOfflineBundle || !offlineLicense) return false;
    const now = Date.now();
    if (now > offlineLicense.expiresAt || now < offlineLicense.issuedAt - 120000) return true;
    try {
      const wmKey = `ppt_offline_wm_${offlineLicense.bundleId}`;
      const prev = Number(localStorage.getItem(wmKey) || '0');
      if (prev > 0 && now + 120000 < prev) return true;
    } catch {
      // ignore storage failure
    }
    return false;
  });
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LANG);
      return saved === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  const s = useMemo(() => getStrings(lang), [lang]);

  const classesStorageKey = offlineLicense
    ? `${STORAGE_KEY_CLASSES}_${offlineLicense.bundleId}`
    : STORAGE_KEY_CLASSES;
  const deletedClassesStorageKey = offlineLicense
    ? `${STORAGE_KEY_DELETED_CLASSES}_${offlineLicense.bundleId}`
    : STORAGE_KEY_DELETED_CLASSES;
  const activeIdStorageKey = offlineLicense
    ? `${STORAGE_KEY_ACTIVE_ID}_${offlineLicense.bundleId}`
    : STORAGE_KEY_ACTIVE_ID;

  const [classes, setClasses] = useState<ClassRoom[]>(() => {
    try {
      const raw = localStorage.getItem(classesStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((c, idx) => hydrateClass(c, idx));
        }
      }
    } catch {
      // ignore corrupted storage
    }
    return [];
  });

  const [deletedClasses, setDeletedClasses] = useState<DeletedClassRecord[]>(() => {
    try {
      const raw = localStorage.getItem(deletedClassesStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item, idx) => hydrateDeletedClassRecord(item, idx))
            .filter((item): item is DeletedClassRecord => Boolean(item));
        }
      }
    } catch {
      // ignore corrupted storage
    }
    return [];
  });

  const [currentClassId, setCurrentClassId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(activeIdStorageKey);
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<TabId>('points');
  const [uiStyle, setUiStyle] = useState<UiStyleId>(() => {
    try {
      return parseSavedUiStyle(
        localStorage.getItem(STORAGE_KEY_UI_STYLE),
        localStorage.getItem(STORAGE_KEY_THEME)
      );
    } catch {
      return 'broadcast';
    }
  });
  const [colorMode, setColorMode] = useState<ColorMode>(() => {
    try {
      return parseSavedColorMode(
        localStorage.getItem(STORAGE_KEY_COLOR_MODE),
        localStorage.getItem(STORAGE_KEY_THEME)
      );
    } catch {
      return 'dark';
    }
  });
  const [backupName, setBackupName] = useState<string>(() => {
    try {
      return normalizeBackupName(
        localStorage.getItem(STORAGE_KEY_BACKUP_NAME) || DEFAULT_BACKUP_BASENAME,
        offlineLicense?.username || teacherSession?.teacher?.username
      );
    } catch {
      return DEFAULT_BACKUP_BASENAME;
    }
  });
  const isDark = colorMode === 'dark';
  const [isMuted, setIsMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);
  const [lastOvertake, setLastOvertake] = useState<OvertakeEvent | null>(null);
  const [lastUpdateTick, setLastUpdateTick] = useState<number>(0);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'success' | 'info' | 'danger';
  } | null>(null);

  // TV Broadcast Spotlight state (defaults to OFF so there's zero unsolicited distraction)
  const [autoSpotlight, setAutoSpotlight] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_AUTO_SPOTLIGHT) === 'true';
    } catch {
      return false;
    }
  });
  const [resumeAutoSpotlightOnBoard, setResumeAutoSpotlightOnBoard] = useState<boolean>(false);
  const [activeSpotlight, setActiveSpotlight] = useState<SpotlightData | null>(null);
  const spotlightCursorRef = useRef(0);
  const spotlightHideTimerRef = useRef<number | null>(null);

  const [matchHomePreselect, setMatchHomePreselect] = useState<string | null>(null);
  const [matchAwayPreselect, setMatchAwayPreselect] = useState<string | null>(null);
  const [matchPreselectNonce, setMatchPreselectNonce] = useState<number>(0);

  // Startup TV Broadcast Intro & Post-Competition Standings Impact
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [lastCompetitionImpact, setLastCompetitionImpact] =
    useState<CompetitionImpact | null>(null);

  // Global TV Broadcast Activity Timer State
  const [timerViewMode, setTimerViewMode] = useState<TimerViewMode>('closed');
  const [timerTotalSeconds, setTimerTotalSeconds] = useState<number>(120);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number>(120);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerLabel, setTimerLabel] = useState<string>('');

  const [isCreateClassOpen, setIsCreateClassOpen] = useState(false);
  const [isAddStudentsOpen, setIsAddStudentsOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isEditClassOpen, setIsEditClassOpen] = useState(false);
  const [passwordTargetClass, setPasswordTargetClass] = useState<ClassRoom | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isBackupCenterOpen, setIsBackupCenterOpen] = useState(false);
  const [isBackupFirstClassPrompt, setIsBackupFirstClassPrompt] = useState(false);
  const [isStatementOpen, setIsStatementOpen] = useState(false);
  const [statementStudentId, setStatementStudentId] = useState<string | null>(null);
  const [trialUpgradeReason, setTrialUpgradeReason] = useState<TrialUpgradeReason | null>(null);

  const buildIsTrial =
    typeof __PPT_BUILD_TRIAL__ !== 'undefined' && Boolean(__PPT_BUILD_TRIAL__);
  const rawTrial = offlineLicense?.trial ?? teacherSession?.teacher?.trial;
  const trialLimits: TrialLimits | null = useMemo(() => {
    if (rawTrial?.isTrial) {
      return {
        isTrial: true,
        maxClasses: Math.max(1, rawTrial.maxClasses || 1),
        maxStudents: Math.max(2, rawTrial.maxStudents || 6),
        disableBackupExport: Boolean(rawTrial.disableBackupExport) || buildIsTrial,
      };
    }
    if (buildIsTrial) {
      return {
        isTrial: true,
        maxClasses: 1,
        maxStudents: 6,
        disableBackupExport: true,
      };
    }
    return null;
  }, [rawTrial, buildIsTrial]);

  const isAuthorized = Boolean(
    (isOfflineBundle &&
      offlineLicense &&
      !offlineTampered &&
      !offlineRuntimeTampered &&
      !offlineExpiredLock) ||
      (!isOfflineBundle && teacherSession)
  );

  const anyModalOpen =
    !isAuthorized ||
    showSplash ||
    timerViewMode === 'fullscreen' ||
    isCreateClassOpen ||
    isAddStudentsOpen ||
    Boolean(editingStudent) ||
    isEditClassOpen ||
    Boolean(passwordTargetClass) ||
    isHelpOpen ||
    isBackupCenterOpen ||
    isStatementOpen ||
    Boolean(trialUpgradeReason);

  const currentClass = useMemo(() => {
    if (classes.length === 0) return null;
    const found = classes.find((c) => c.id === currentClassId);
    return found || classes[0];
  }, [classes, currentClassId]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = s.documentTitle;
    try {
      localStorage.setItem(STORAGE_KEY_LANG, lang);
    } catch {
      // ignore
    }
  }, [lang, s.documentTitle]);

  useEffect(() => {
    if (isOfflineBundle) return;
    try {
      if (teacherSession) {
        sessionStorage.setItem('pptTeacherSession', JSON.stringify(teacherSession));
      } else {
        sessionStorage.removeItem('pptTeacherSession');
      }
    } catch {
      // ignore
    }
  }, [isOfflineBundle, teacherSession]);

  const backupKey = useMemo(() => {
    if (offlineLicense) return offlineLicense.bundleId;
    if (teacherSession?.teacher?.username) return `online_${teacherSession.teacher.username}`;
    return null;
  }, [offlineLicense, teacherSession]);

  const activeUsername = offlineLicense?.username || teacherSession?.teacher?.username;
  const activeUsernameRef = useRef<string | undefined>(activeUsername);
  activeUsernameRef.current = activeUsername;

  const backupHandleRef = useRef<FileSystemFileHandleLike | null>(null);
  const sameFolderBridgeRef = useRef<boolean>(false);
  const didHydrateBackupRef = useRef<boolean>(false);
  const [backupFileLinked, setBackupFileLinked] = useState<boolean>(false);
  const [backupMode, setBackupMode] = useState<
    'same-folder' | 'handle' | 'needs-permission' | 'browser-only'
  >('browser-only');
  const [lastDiskSaveAt, setLastDiskSaveAt] = useState<number | null>(null);
  const [justSavedWorkspace, setJustSavedWorkspace] = useState<boolean>(false);
  const savedIndicatorTimerRef = useRef<number | null>(null);
  const classesRef = useRef<ClassRoom[]>(classes);
  const deletedClassesRef = useRef<DeletedClassRecord[]>(deletedClasses);
  const currentClassIdRef = useRef<string | null>(currentClass?.id || currentClassId);

  classesRef.current = classes;
  deletedClassesRef.current = deletedClasses;
  currentClassIdRef.current = currentClass?.id || currentClassId;

  useEffect(() => {
    if (!trialLimits?.isTrial) return;
    setClasses((prev) => {
      const overClasses = prev.length > trialLimits.maxClasses;
      const overStudents = prev.some((c) => c.students.length > trialLimits.maxStudents);
      if (!overClasses && !overStudents) return prev;
      return prev.slice(0, trialLimits.maxClasses).map((c) => ({
        ...c,
        students: c.students.slice(0, trialLimits.maxStudents),
      }));
    });
  }, [trialLimits]);

  useEffect(() => {
    if (!trialLimits?.isTrial) return;
    if (uiStyle !== 'broadcast') setUiStyle('broadcast');
    if (autoSpotlight) setAutoSpotlight(false);
    if (resumeAutoSpotlightOnBoard) setResumeAutoSpotlightOnBoard(false);
    if (activeSpotlight) setActiveSpotlight(null);
    if (activeTab === 'match') setActiveTab('points');
    if (timerViewMode !== 'closed') {
      setTimerRunning(false);
      setTimerViewMode('closed');
    }
    if (isStatementOpen) setIsStatementOpen(false);
  }, [
    trialLimits?.isTrial,
    uiStyle,
    autoSpotlight,
    resumeAutoSpotlightOnBoard,
    activeSpotlight,
    activeTab,
    timerViewMode,
    isStatementOpen,
  ]);

  const handleChangeUiStyle = useCallback(
    (nextStyle: UiStyleId) => {
      if (trialLimits?.isTrial && nextStyle !== 'broadcast') {
        setTrialUpgradeReason('themes');
        return;
      }
      setUiStyle(nextStyle);
    },
    [trialLimits?.isTrial]
  );

  useEffect(() => {
    classesRef.current = classes;
    try {
      localStorage.setItem(classesStorageKey, JSON.stringify(classes));
      if (backupKey && didHydrateBackupRef.current) {
        markLocalSnapshotUpdatedAt(backupKey);
      }
    } catch {
      // ignore
    }
  }, [classes, classesStorageKey, backupKey]);

  useEffect(() => {
    deletedClassesRef.current = deletedClasses;
    try {
      localStorage.setItem(deletedClassesStorageKey, JSON.stringify(deletedClasses));
      if (backupKey && didHydrateBackupRef.current) {
        markLocalSnapshotUpdatedAt(backupKey);
      }
    } catch {
      // ignore
    }
  }, [deletedClasses, deletedClassesStorageKey, backupKey]);

  useEffect(() => {
    const resolvedActiveId = currentClass?.id || currentClassId;
    currentClassIdRef.current = resolvedActiveId;
    try {
      if (resolvedActiveId) {
        localStorage.setItem(activeIdStorageKey, resolvedActiveId);
      }
    } catch {
      // ignore
    }
  }, [currentClass?.id, currentClassId, activeIdStorageKey]);

  const backupNameRef = useRef<string>(backupName);
  backupNameRef.current = backupName;

  const applySettingsFromSnapshot = useCallback((snap: Partial<OfflineBackupSnapshot>) => {
    if (!snap || typeof snap !== 'object') return;
    if (typeof snap.backupName === 'string' && snap.backupName.trim()) {
      setBackupName(normalizeBackupName(snap.backupName, activeUsernameRef.current));
    }
    const settings = snap.settings;
    if (!settings || typeof settings !== 'object') return;

    if (settings.lang === 'ar' || settings.lang === 'en') {
      setLang(settings.lang);
    }
    if (
      settings.uiStyle === 'broadcast' ||
      settings.uiStyle === 'classic' ||
      settings.uiStyle === 'ps5' ||
      settings.uiStyle === 'command'
    ) {
      setUiStyle(settings.uiStyle);
    } else if (settings.theme) {
      setUiStyle(parseSavedUiStyle(null, settings.theme));
    }

    if (settings.colorMode === 'dark' || settings.colorMode === 'light') {
      setColorMode(settings.colorMode);
    } else if (typeof settings.isDark === 'boolean') {
      setColorMode(settings.isDark ? 'dark' : 'light');
    } else if (settings.theme) {
      setColorMode(parseSavedColorMode(null, settings.theme));
    }
  }, []);

  const buildBackupSnapshot = useCallback(
    (
      sourceClasses?: ClassRoom[],
      sourceActiveClassId?: string | null,
      sourceDeletedClasses?: DeletedClassRecord[]
    ): OfflineBackupSnapshot => {
      const activeClasses = sourceClasses ?? classesRef.current;
      const activeDeletedClasses = sourceDeletedClasses ?? deletedClassesRef.current;
      const resolvedActiveId =
        sourceActiveClassId !== undefined
          ? sourceActiveClassId
          : currentClassIdRef.current || activeClasses[0]?.id || null;
      const totalStudents = activeClasses.reduce((sum, cls) => sum + cls.students.length, 0);
      const totalMatches = activeClasses.reduce(
        (sum, cls) => sum + (cls.matches ? cls.matches.length : 0),
        0
      );

      return {
        app: 'Class Arena - تحدي الفصل',
        version: 1 as const,
        updatedAt: new Date().toISOString(),
        backupName: sanitizeBackupName(backupNameRef.current),
        teacher: {
          username: offlineLicense?.username || teacherSession?.teacher?.username || 'teacher',
          fullName: offlineLicense?.fullName || teacherSession?.teacher?.fullName || 'Teacher',
        },
        summary: {
          classesCount: activeClasses.length,
          deletedClassesCount: activeDeletedClasses.length,
          totalStudents,
          totalMatches,
          classNames: activeClasses.map((c) => c.name),
        },
        activeClassId: resolvedActiveId,
        classes: activeClasses,
        deletedClasses: activeDeletedClasses,
        settings: {
          lang,
          uiStyle,
          colorMode,
          isDark,
          autoSpotlight,
        },
        ...(offlineLicense ? { bundleId: offlineLicense.bundleId } : {}),
      };
    },
    [offlineLicense, teacherSession, lang, uiStyle, colorMode, isDark, autoSpotlight]
  );

  // Silent Same-Folder Bridge + IndexedDB + Explicit FileSystem Backup every 5 seconds & on tab hide
  useEffect(() => {
    if (__PPT_BUILD_TRIAL__ || trialLimits?.disableBackupExport) return;
    if (!backupKey || offlineTampered || offlineRuntimeTampered) return;
    let cancelled = false;
    didHydrateBackupRef.current = false;
    sameFolderBridgeRef.current = false;

    const flushBackupNow = () => {
      if (!didHydrateBackupRef.current) return;
      const snap = buildBackupSnapshot();
      const useBridge = sameFolderBridgeRef.current;
      persistOfflineSnapshotSilently(
        backupKey,
        snap,
        backupHandleRef.current,
        false,
        useBridge
      ).then((res) => {
        if (!cancelled) {
          if (sameFolderBridgeRef.current) {
            setBackupFileLinked(true);
            setBackupMode('same-folder');
            if (res.wroteDisk) setLastDiskSaveAt(Date.now());
          } else if (res.wroteDisk) {
            setBackupFileLinked(true);
            if (backupHandleRef.current) setBackupMode('handle');
            setLastDiskSaveAt(Date.now());
          } else if (res.needsPermission) {
            setBackupFileLinked(false);
            setBackupMode('needs-permission');
          }
        }
      });
    };

    const flushBeaconOnLeave = () => {
      if (!didHydrateBackupRef.current) return;
      const snap = buildBackupSnapshot();
      if (sameFolderBridgeRef.current) {
        beaconSameFolderBackup(snap);
      }
      void persistOfflineSnapshotSilently(
        backupKey,
        snap,
        backupHandleRef.current,
        false,
        sameFolderBridgeRef.current
      );
    };

    (async () => {
      try {
        // Normalize any legacy per-user backup name (e.g. ClassArena_wrf_Backup / ClassArena______Backup)
        setBackupName((cur) => normalizeBackupName(cur, activeUsernameRef.current));
        await purgeAllLegacyBackupHandles(activeUsernameRef.current);

        // 1) Check optional HTTP local folder bridge (only active when running standalone ppt-local-folder bridge)
        const probe = await probeSameFolderBackup(backupNameRef.current);
        if (!cancelled && probe.available && probe.isLocalFolderBridge) {
          sameFolderBridgeRef.current = true;
          setBackupFileLinked(true);
          setBackupMode('same-folder');
          if (probe.snapshot && Array.isArray(probe.snapshot.classes)) {
            const diskMs = Date.parse(probe.snapshot.updatedAt || '') || 0;
            const localMs = getLocalSnapshotUpdatedAt(backupKey);
            const diskHasClasses = probe.snapshot.classes.length > 0;
            const diskDeletedList = Array.isArray(probe.snapshot.deletedClasses)
              ? probe.snapshot.deletedClasses
                  .map((item, idx) => hydrateDeletedClassRecord(item, idx))
                  .filter((item): item is DeletedClassRecord => Boolean(item))
              : [];
            const diskHasDeleted = diskDeletedList.length > 0;
            const isEmptySeed = diskMs <= 1000 && !diskHasClasses && !diskHasDeleted;

            const isWorkspaceEmpty =
              classesRef.current.length === 0 && deletedClassesRef.current.length === 0;
            const shouldRestoreFromDisk =
              !isEmptySeed &&
              ((isWorkspaceEmpty && (diskHasClasses || diskHasDeleted)) ||
                (isOfflineBundle &&
                  diskMs > localMs + 2000 &&
                  (diskHasClasses || diskHasDeleted || classesRef.current.length === 0)));

            if (shouldRestoreFromDisk) {
              const hydrated = probe.snapshot.classes.map((c, idx) => hydrateClass(c, idx));
              classesRef.current = hydrated;
              deletedClassesRef.current = diskDeletedList;
              if (probe.snapshot.activeClassId) {
                currentClassIdRef.current = probe.snapshot.activeClassId;
                setCurrentClassId(probe.snapshot.activeClassId);
              }
              setClasses(hydrated);
              setDeletedClasses(diskDeletedList);
              applySettingsFromSnapshot(probe.snapshot);
              if (diskMs > 0) markLocalSnapshotUpdatedAt(backupKey, diskMs);
            }
          }
        }

        // 2) Load File System Access handle
        if (!cancelled) {
          const savedHandle = await loadSavedBackupHandle(backupKey);
          if (!cancelled && savedHandle) {
            if (
              savedHandle.name &&
              isLegacyPerUserBackupName(savedHandle.name, activeUsernameRef.current)
            ) {
              await clearSavedBackupHandle(backupKey);
              backupHandleRef.current = null;
              if (!cancelled && !sameFolderBridgeRef.current) {
                setBackupFileLinked(false);
                setBackupMode('browser-only');
              }
            } else {
              backupHandleRef.current = savedHandle;
              if (savedHandle.queryPermission) {
                const perm = await savedHandle
                  .queryPermission({ mode: 'readwrite' })
                  .catch(() => 'prompt');
                if (!cancelled) {
                  setBackupFileLinked(perm === 'granted' || sameFolderBridgeRef.current);
                  setBackupMode(
                    perm === 'granted'
                      ? 'handle'
                      : sameFolderBridgeRef.current
                      ? 'same-folder'
                      : 'needs-permission'
                  );
                }
              }
            }
          }
        }

        // 3) Fallback restore from IndexedDB in offline mode when workspace is empty
        if (
          !cancelled &&
          isOfflineBundle &&
          classesRef.current.length === 0 &&
          deletedClassesRef.current.length === 0
        ) {
          const snap = await loadSavedSnapshot(backupKey);
          if (!cancelled && snap && Array.isArray(snap.classes)) {
            const idbDeleted = Array.isArray(snap.deletedClasses)
              ? snap.deletedClasses
                  .map((item, idx) => hydrateDeletedClassRecord(item, idx))
                  .filter((item): item is DeletedClassRecord => Boolean(item))
              : [];
            if (snap.classes.length > 0 || idbDeleted.length > 0) {
              const hydrated = snap.classes.map((c, idx) => hydrateClass(c, idx));
              classesRef.current = hydrated;
              deletedClassesRef.current = idbDeleted;
              if (snap.activeClassId) currentClassIdRef.current = snap.activeClassId;
              setClasses(hydrated);
              setDeletedClasses(idbDeleted);
              if (snap.activeClassId) setCurrentClassId(snap.activeClassId);
              applySettingsFromSnapshot(snap);
            }
          }
        }
      } finally {
        if (!cancelled) {
          didHydrateBackupRef.current = true;
          flushBackupNow();
        }
      }
    })();

    const tryReconnectBridge = async () => {
      if (cancelled || !isOfflineBundle || sameFolderBridgeRef.current) return;
      const probe = await probeSameFolderBackup(backupNameRef.current);
      if (!cancelled && probe.available && probe.isLocalFolderBridge) {
        sameFolderBridgeRef.current = true;
        setBackupFileLinked(true);
        setBackupMode('same-folder');
        flushBackupNow();
      }
    };

    const timerId = window.setInterval(flushBackupNow, OFFLINE_BACKUP_INTERVAL_MS);
    const bridgeRetryId = window.setInterval(() => {
      void tryReconnectBridge();
    }, 12000);
    const onWindowFocus = () => {
      void tryReconnectBridge();
    };
    const onVisibilityOrHide = () => {
      if (document.visibilityState === 'hidden') {
        flushBeaconOnLeave();
      } else {
        void tryReconnectBridge();
      }
    };
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('pagehide', flushBeaconOnLeave);
    window.addEventListener('beforeunload', flushBeaconOnLeave);
    document.addEventListener('visibilitychange', onVisibilityOrHide);

    return () => {
      cancelled = true;
      window.clearInterval(timerId);
      window.clearInterval(bridgeRetryId);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('pagehide', flushBeaconOnLeave);
      window.removeEventListener('beforeunload', flushBeaconOnLeave);
      document.removeEventListener('visibilitychange', onVisibilityOrHide);
    };
  }, [
    backupKey,
    isOfflineBundle,
    offlineTampered,
    offlineRuntimeTampered,
    trialLimits?.disableBackupExport,
    buildBackupSnapshot,
    applySettingsFromSnapshot,
  ]);

  // Windows EXE Desktop Host Heartbeat & Clean Exit Beacon
  useEffect(() => {
    if (typeof window === 'undefined' || !window.__PPT_EXE_MODE__) return;
    const ping = () => {
      void fetch('/__exe_heartbeat', { method: 'POST', keepalive: true }).catch(() => {});
    };
    ping();
    const hbTimer = window.setInterval(ping, 3000);
    const sendClosing = () => {
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/__exe_closing');
        } else {
          void fetch('/__exe_closing', { method: 'POST', keepalive: true }).catch(() => {});
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('pagehide', sendClosing);
    window.addEventListener('beforeunload', sendClosing);
    return () => {
      window.clearInterval(hbTimer);
      window.removeEventListener('pagehide', sendClosing);
      window.removeEventListener('beforeunload', sendClosing);
    };
  }, []);

  // Immediate silent backup whenever classes, deleted archive, or UI preferences change
  useEffect(() => {
    if (__PPT_BUILD_TRIAL__ || trialLimits?.disableBackupExport) return;
    if (!backupKey || offlineTampered || offlineRuntimeTampered) return;
    if (!didHydrateBackupRef.current) return;
    let cancelled = false;
    const debounceId = window.setTimeout(() => {
      if (!didHydrateBackupRef.current) return;
      const snap = buildBackupSnapshot(
        classes,
        currentClass?.id || currentClassId,
        deletedClasses
      );
      const useBridge = sameFolderBridgeRef.current;
      persistOfflineSnapshotSilently(
        backupKey,
        snap,
        backupHandleRef.current,
        false,
        useBridge
      ).then((res) => {
        if (!cancelled) {
          if (sameFolderBridgeRef.current) {
            setBackupFileLinked(true);
            setBackupMode('same-folder');
            if (res.wroteDisk) setLastDiskSaveAt(Date.now());
          } else if (res.wroteDisk) {
            setBackupFileLinked(true);
            if (backupHandleRef.current) setBackupMode('handle');
            setLastDiskSaveAt(Date.now());
          } else if (res.needsPermission) {
            setBackupFileLinked(false);
            setBackupMode('needs-permission');
          }
        }
      });
    }, OFFLINE_BACKUP_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(debounceId);
    };
  }, [
    backupKey,
    offlineTampered,
    offlineRuntimeTampered,
    trialLimits?.disableBackupExport,
    classes,
    deletedClasses,
    uiStyle,
    colorMode,
    backupName,
    currentClass?.id,
    currentClassId,
    buildBackupSnapshot,
  ]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.ui = uiStyle;
    root.dataset.mode = colorMode;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_KEY_UI_STYLE, uiStyle);
      localStorage.setItem(STORAGE_KEY_COLOR_MODE, colorMode);
    } catch {
      // ignore
    }
  }, [uiStyle, colorMode, isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BACKUP_NAME, backupName);
    } catch {
      // ignore
    }
  }, [backupName]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_AUTO_SPOTLIGHT,
        String(autoSpotlight || resumeAutoSpotlightOnBoard)
      );
    } catch {
      // ignore
    }
  }, [autoSpotlight, resumeAutoSpotlightOnBoard]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Periodic license & session expiration enforcement (offline DOM + clock watermark + online revalidation)
  useEffect(() => {
    if (isOfflineBundle) {
      if (!offlineLicense || offlineTampered) {
        setOfflineRuntimeTampered(true);
        return;
      }
      const wmKey = `ppt_offline_wm_${offlineLicense.bundleId}`;
      const checkOffline = () => {
        const env = readDomEnvelope();
        if (
          !env ||
          env.bundleId !== offlineLicense.bundleId ||
          env.username !== offlineLicense.username ||
          env.expiresAtSec * 1000 !== offlineLicense.expiresAt
        ) {
          setOfflineRuntimeTampered(true);
          return;
        }
        const now = Date.now();
        if (now > offlineLicense.expiresAt || now < offlineLicense.issuedAt - 120000) {
          setOfflineExpiredLock(true);
          return;
        }
        try {
          const prev = Number(localStorage.getItem(wmKey) || '0');
          if (prev > 0 && now + 120000 < prev) {
            setOfflineExpiredLock(true);
            return;
          }
          localStorage.setItem(wmKey, String(Math.max(prev, now)));
        } catch {
          // ignore
        }
      };
      checkOffline();
      const id = window.setInterval(checkOffline, 15000);
      return () => window.clearInterval(id);
    }

    if (!teacherSession) return;
    const checkLocalExpiry = () => {
      if (Date.now() > teacherSession.teacher.expiresAt) {
        setTeacherSession(null);
        setSessionExpiredNotice(true);
      }
    };
    const checkServerSession = async () => {
      try {
        const resp = await fetch('/api/teacher/me', {
          headers: { Authorization: `Bearer ${teacherSession.token}` },
        });
        if (!resp.ok) {
          setTeacherSession(null);
          setSessionExpiredNotice(true);
        }
      } catch {
        // tolerate transient network blip
      }
    };
    checkServerSession();
    const localId = window.setInterval(checkLocalExpiry, 15000);
    const serverId = window.setInterval(checkServerSession, 60000);

    return () => {
      window.clearInterval(localId);
      window.clearInterval(serverId);
    };
  }, [isOfflineBundle, offlineLicense, offlineTampered, teacherSession]);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'info' | 'danger' = 'success') => {
      setToast({ message, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 2400);
    },
    []
  );

  const triggerSpotlight = useCallback(
    (manual = false) => {
      if (trialLimits?.isTrial) {
        if (manual) setTrialUpgradeReason('spotlight');
        return;
      }
      const candidates = buildSpotlightCandidates(currentClass);
      if (candidates.length === 0) {
        if (manual) showToast(s.toasts.noSpotlightData, 'info');
        return;
      }
      const picked = candidates[spotlightCursorRef.current % candidates.length];
      spotlightCursorRef.current += 1;

      const ts = Date.now();
      setActiveSpotlight({ ...picked, timestamp: ts });
      if (manual) {
        soundEngine.playBroadcastSting();
      }
      if (spotlightHideTimerRef.current) {
        window.clearTimeout(spotlightHideTimerRef.current);
      }
      spotlightHideTimerRef.current = window.setTimeout(() => {
        setActiveSpotlight((prev) => (prev?.timestamp === ts ? null : prev));
      }, SPOTLIGHT_DURATION_MS);
    },
    [trialLimits?.isTrial, currentClass, s.toasts.noSpotlightData, showToast]
  );

  // Automatic Real-Match Periodic Spotlight
  useEffect(() => {
    if (!autoSpotlight || !currentClass || currentClass.students.length === 0 || anyModalOpen) {
      return;
    }

    const initialTimer = window.setTimeout(() => {
      triggerSpotlight(false);
    }, 8500);

    const cycleInterval = window.setInterval(() => {
      triggerSpotlight(false);
    }, SPOTLIGHT_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(cycleInterval);
    };
  }, [autoSpotlight, currentClass?.id, anyModalOpen, triggerSpotlight]);

  useEffect(() => {
    return () => {
      if (spotlightHideTimerRef.current) window.clearTimeout(spotlightHideTimerRef.current);
    };
  }, []);

  // Global TV Activity Countdown Tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          soundEngine.playTimerEnd();
          soundEngine.playWhistle();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const handleSelectTab = useCallback(
    (nextTab: TabId) => {
      if (nextTab === 'match' && trialLimits?.isTrial) {
        setTrialUpgradeReason('match');
        return;
      }
      setActiveTab(nextTab);
      const isFocusTab = nextTab === 'draw' || nextTab === 'match' || nextTab === 'studio';
      if (isFocusTab) {
        if (spotlightHideTimerRef.current) {
          window.clearTimeout(spotlightHideTimerRef.current);
          spotlightHideTimerRef.current = null;
        }
        setActiveSpotlight(null);
        if (autoSpotlight) {
          setResumeAutoSpotlightOnBoard(true);
          setAutoSpotlight(false);
        }
      } else if (nextTab === 'points' || nextTab === 'standings') {
        if (resumeAutoSpotlightOnBoard) {
          setAutoSpotlight(true);
          setResumeAutoSpotlightOnBoard(false);
        }
      }
    },
    [trialLimits?.isTrial, autoSpotlight, resumeAutoSpotlightOnBoard]
  );

  const handleToggleAutoSpotlight = useCallback(() => {
    if (trialLimits?.isTrial) {
      setTrialUpgradeReason('spotlight');
      return;
    }
    setResumeAutoSpotlightOnBoard(false);
    setAutoSpotlight((v) => !v);
  }, [trialLimits?.isTrial]);

  const triggerOvertakeBanner = useCallback((evt: OvertakeEvent) => {
    setLastOvertake(evt);
    soundEngine.playOvertake();
    if (evt.newRank === 1) {
      launchCelebrationConfetti();
    }
    window.setTimeout(() => {
      setLastOvertake((prev) => (prev?.timestamp === evt.timestamp ? null : prev));
    }, 3800);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    soundEngine.setMuted(next);
    setIsMuted(next);
  };

  const handleSelectClass = (classId: string) => {
    const target = classes.find((c) => c.id === classId);
    if (!target) return;
    if (target.password && target.id !== currentClass?.id) {
      setPasswordTargetClass(target);
      return;
    }
    setCurrentClassId(target.id);
    setMatchHomePreselect(null);
    setMatchAwayPreselect(null);
    setUndoAction(null);
    setLastOvertake(null);
    setActiveSpotlight(null);
    spotlightCursorRef.current = 0;
  };

  const openCreateClassModal = useCallback(() => {
    if (trialLimits?.isTrial && classes.length >= trialLimits.maxClasses) {
      setTrialUpgradeReason('classes');
      return;
    }
    setIsCreateClassOpen(true);
  }, [trialLimits, classes.length]);

  const openAddStudentsModal = useCallback(() => {
    if (
      trialLimits?.isTrial &&
      currentClass &&
      currentClass.students.length >= trialLimits.maxStudents
    ) {
      setTrialUpgradeReason('students');
      return;
    }
    setIsAddStudentsOpen(true);
  }, [trialLimits, currentClass]);

  const handleCreateClass = async (
    name: string,
    studentNames: string[],
    password: string | null,
    options?: { linkJsonFile: boolean }
  ) => {
    if (trialLimits?.isTrial && classes.length >= trialLimits.maxClasses) {
      setTrialUpgradeReason('classes');
      return;
    }
    const maxAllowed = trialLimits?.isTrial ? trialLimits.maxStudents : 60;
    const cappedNames = studentNames.slice(0, maxAllowed);
    const now = Date.now();
    const isFirstClass = classes.length === 0 && deletedClasses.length === 0;
    const newStudents: Student[] = cappedNames.map((sName, idx) =>
      hydrateStudent({ id: `${now}-${idx}`, name: sName, previousRank: idx + 1 }, idx)
    );
    const newClass: ClassRoom = {
      id: `${now}`,
      name,
      password: trialLimits?.isTrial ? null : password,
      students: newStudents,
      createdAt: new Date().toISOString(),
      news: [
        {
          id: `${now}-init`,
          source: 'ضربة البداية',
          message: `فصل "${name}" بدأ بـ ${newStudents.length} طالب — بالتوفيق للجميع!`,
          enSource: 'Kickoff',
          enMessage: `Class "${name}" kicked off with ${newStudents.length} students!`,
          timestamp: new Date().toISOString(),
          classId: `${now}`,
          className: name,
          type: 'info',
        },
      ],
      matches: [],
    };
    const nextClasses = [newClass, ...classes];
    classesRef.current = nextClasses;
    currentClassIdRef.current = newClass.id;
    setClasses(nextClasses);
    setCurrentClassId(newClass.id);
    handleSelectTab('points');

    if (__PPT_BUILD_TRIAL__ || trialLimits?.disableBackupExport) {
      showToast(s.toasts.createdClass(name));
      return;
    }

    const isExeSameFolder = Boolean(
      typeof window !== 'undefined' && window.__PPT_EXE_MODE__ && sameFolderBridgeRef.current
    );

    if (isExeSameFolder && !options?.linkJsonFile && backupKey) {
      if (isFirstClass || backupNameRef.current === DEFAULT_BACKUP_BASENAME) {
        const chosenName = sanitizeBackupName(name);
        backupNameRef.current = chosenName;
        setBackupName(chosenName);
      }
      const snap = buildBackupSnapshot(nextClasses, newClass.id, deletedClasses);
      const res = await persistOfflineSnapshotSilently(
        backupKey,
        snap,
        backupHandleRef.current,
        false,
        true
      );
      setBackupFileLinked(true);
      setBackupMode('same-folder');
      if (res.wroteDisk) setLastDiskSaveAt(Date.now());
      markJustSaved();
      showToast(
        s.toasts.createdClassExeSameFolder(
          name,
          res.sameFolderFile || toBackupFilename(backupNameRef.current)
        )
      );
      return;
    }

    const shouldPickJsonFile = options?.linkJsonFile ?? (!backupHandleRef.current && !isExeSameFolder);

    if (shouldPickJsonFile && backupKey) {
      const suggestedBase = sanitizeBackupName(name);
      const suggestedFilename = toBackupFilename(suggestedBase);

      // Call showSaveFilePicker immediately within the submit user gesture (before any await)
      const { handle, blockedByOrigin } = await pickAndSaveBackupHandle(
        backupKey,
        suggestedFilename
      );

      if (handle) {
        const chosenName = handle.name ? sanitizeBackupName(handle.name) : suggestedBase;
        backupNameRef.current = chosenName;
        setBackupName(chosenName);
        backupHandleRef.current = handle;

        const snap = buildBackupSnapshot(nextClasses, newClass.id, deletedClasses);
        const res = await persistOfflineSnapshotSilently(
          backupKey,
          snap,
          handle,
          true,
          sameFolderBridgeRef.current
        );
        if (res.wroteDisk) {
          setBackupFileLinked(true);
          setBackupMode('handle');
          setLastDiskSaveAt(Date.now());
          markJustSaved();
          showToast(
            s.toasts.createdClassAndLinked(name, handle.name || toBackupFilename(chosenName))
          );
        } else {
          showToast(s.toasts.createdClass(name));
        }
        return;
      }

      if (blockedByOrigin) {
        if (backupNameRef.current === DEFAULT_BACKUP_BASENAME) {
          backupNameRef.current = suggestedBase;
          setBackupName(suggestedBase);
        }
        const snap = buildBackupSnapshot(nextClasses, newClass.id, deletedClasses);
        await persistOfflineSnapshotSilently(
          backupKey,
          snap,
          backupHandleRef.current,
          false,
          sameFolderBridgeRef.current
        );
        markJustSaved();
        setIsBackupFirstClassPrompt(true);
        setIsBackupCenterOpen(true);
        return;
      }

      const snap = buildBackupSnapshot(nextClasses, newClass.id, deletedClasses);
      await persistOfflineSnapshotSilently(
        backupKey,
        snap,
        backupHandleRef.current,
        false,
        sameFolderBridgeRef.current
      );
      showToast(s.toasts.createdClassPickerCancelled(name), 'info');
      return;
    }

    if (backupKey && backupHandleRef.current) {
      const snap = buildBackupSnapshot(nextClasses, newClass.id, deletedClasses);
      const res = await persistOfflineSnapshotSilently(
        backupKey,
        snap,
        backupHandleRef.current,
        true,
        sameFolderBridgeRef.current
      );
      if (res.wroteDisk) {
        setBackupFileLinked(true);
        setBackupMode('handle');
        setLastDiskSaveAt(Date.now());
        markJustSaved();
      }
    }

    if (
      isFirstClass &&
      !isExeSameFolder &&
      !sameFolderBridgeRef.current &&
      !backupHandleRef.current
    ) {
      if (backupNameRef.current === DEFAULT_BACKUP_BASENAME) {
        const chosenName = sanitizeBackupName(name);
        backupNameRef.current = chosenName;
        setBackupName(chosenName);
      }
      setIsBackupFirstClassPrompt(true);
      setIsBackupCenterOpen(true);
      showToast(s.toasts.createdClass(name));
    } else {
      showToast(s.toasts.createdClass(name));
    }
  };

  const handleCreateDemoClass = async () => {
    if (trialLimits?.isTrial && classes.length >= trialLimits.maxClasses) {
      setTrialUpgradeReason('classes');
      return;
    }
    const isFirstClass = classes.length === 0 && deletedClasses.length === 0;
    const demo = createDemoClass();
    const uniqueId = `demo-${Date.now()}`;
    const demoStudents = trialLimits?.isTrial
      ? demo.students.slice(0, trialLimits.maxStudents)
      : demo.students;
    const cloned: ClassRoom = {
      ...demo,
      id: uniqueId,
      students: demoStudents,
      name: classes.some((c) => c.name === demo.name)
        ? `${demo.name} (${classes.length + 1})`
        : demo.name,
    };
    const nextClasses = [cloned, ...classes];
    classesRef.current = nextClasses;
    currentClassIdRef.current = cloned.id;
    setClasses(nextClasses);
    setCurrentClassId(cloned.id);
    handleSelectTab('points');

    if (__PPT_BUILD_TRIAL__ || trialLimits?.disableBackupExport) {
      showToast(s.toasts.loadedDemo);
      return;
    }

    const isExeSameFolder = Boolean(
      typeof window !== 'undefined' && window.__PPT_EXE_MODE__ && sameFolderBridgeRef.current
    );

    if (isFirstClass && !isExeSameFolder && !backupHandleRef.current && backupKey) {
      const suggestedBase = sanitizeBackupName(cloned.name);
      if (backupNameRef.current === DEFAULT_BACKUP_BASENAME) {
        backupNameRef.current = suggestedBase;
        setBackupName(suggestedBase);
      }
      const { handle } = await pickAndSaveBackupHandle(
        backupKey,
        toBackupFilename(suggestedBase)
      );
      if (handle) {
        const chosenName = handle.name ? sanitizeBackupName(handle.name) : suggestedBase;
        backupNameRef.current = chosenName;
        setBackupName(chosenName);
        backupHandleRef.current = handle;
        const snap = buildBackupSnapshot(nextClasses, cloned.id, deletedClasses);
        const res = await persistOfflineSnapshotSilently(
          backupKey,
          snap,
          handle,
          true,
          sameFolderBridgeRef.current
        );
        if (res.wroteDisk) {
          setBackupFileLinked(true);
          setBackupMode('handle');
          setLastDiskSaveAt(Date.now());
          markJustSaved();
          showToast(
            s.toasts.createdClassAndLinked(cloned.name, handle.name || toBackupFilename(chosenName))
          );
          return;
        }
      }
      setIsBackupFirstClassPrompt(true);
      setIsBackupCenterOpen(true);
      showToast(s.toasts.loadedDemo);
      return;
    }

    showToast(s.toasts.loadedDemo);
  };

  const handleUpdatePoints = (
    studentId: string,
    category: EditableCategory,
    delta: number,
    source: PointHistorySource = 'manual'
  ) => {
    if (!currentClass) return;

    const oldSorted = sortStandings(currentClass.students);
    const prevRankMap = new Map<string, number>();
    oldSorted.forEach((st, idx) => prevRankMap.set(st.id, idx + 1));

    setUndoAction({
      description: 'edit',
      classId: currentClass.id,
      previousStudents: currentClass.students.map((st) => ({ ...st })),
    });

    const changeTimestamp = new Date().toISOString();
    const changeNonce = Date.now();

    const nextStudents = currentClass.students.map((st) => {
      const baseRank = prevRankMap.get(st.id) ?? st.previousRank;
      if (st.id !== studentId) return { ...st, previousRank: baseRank };
      const prevTotal = calculateTotalPoints(st);
      const nextVal = Math.max(0, (st[category] || 0) + delta);
      const nextStudent: Student = {
        ...st,
        previousRank: baseRank,
        [category]: nextVal,
        lastActivity: changeTimestamp,
      };
      nextStudent.points = calculateTotalPoints(nextStudent);
      const actualDelta = nextStudent.points - prevTotal;

      if (actualDelta !== 0) {
        const existingHistory = Array.isArray(st.history) ? st.history : [];
        const baseHistory: PointHistoryEntry[] =
          existingHistory.length === 0 && prevTotal > 0
            ? [
                {
                  id: `init-${st.id}-${changeNonce}`,
                  timestamp: st.lastActivity || changeTimestamp,
                  category: 'concentration',
                  delta: prevTotal,
                  beforePoints: 0,
                  afterPoints: prevTotal,
                  source: 'initial',
                },
              ]
            : existingHistory;

        const newEntry: PointHistoryEntry = {
          id: `pt-${st.id}-${changeNonce}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: changeTimestamp,
          category,
          delta: actualDelta,
          beforePoints: prevTotal,
          afterPoints: nextStudent.points,
          source,
        };
        nextStudent.history = [...baseHistory, newEntry].slice(-250);
      }

      return nextStudent;
    });

    const newSorted = sortStandings(nextStudents);
    const newRankMap = new Map<string, number>();
    newSorted.forEach((st, idx) => newRankMap.set(st.id, idx + 1));

    const target = nextStudents.find((st) => st.id === studentId);
    const oldRank = prevRankMap.get(studentId) || 1;
    const newRank = newRankMap.get(studentId) || 1;

    const generatedNews: NewsItem[] = [];
    const nowIso = new Date().toISOString();
    const newLeader = newSorted[0];
    const oldLeader = oldSorted[0];
    const leaderChanged = newLeader && oldLeader && newLeader.id !== oldLeader.id;

    const arCat = getCategoryLabel(category, 'ar');
    const enCat = getCategoryLabel(category, 'en');

    if (target && newRank < oldRank) {
      const passedNames = oldSorted
        .filter((other) => {
          const otherOld = prevRankMap.get(other.id) || 0;
          const otherNew = newRankMap.get(other.id) || 0;
          return other.id !== studentId && otherOld < oldRank && otherNew > newRank;
        })
        .map((other) => other.name);

      triggerOvertakeBanner({
        studentId: target.id,
        studentName: target.name,
        newRank,
        passedNames,
        timestamp: Date.now(),
      });

      const arMsg =
        newRank === 1
          ? `صدارة جديدة! ${target.name} تصدّر المركز #1 برصيد ${target.points} نقطة!`
          : `تقدّم رائع! ${target.name} تجاوز ${passedNames.join(' و ') || 'منافسه'} وأصبح في المركز #${newRank} (${target.points} ن)!`;
      const enMsg =
        newRank === 1
          ? `New table leader! ${target.name} claims #1 with ${target.points} pts!`
          : `Big climb! ${target.name} passed ${passedNames.join(' & ') || 'rival'} to reach #${newRank} (${target.points} pts)!`;

      generatedNews.push({
        id: `news-${Date.now()}-ov`,
        source: newRank === 1 ? 'متصدر جديد!' : 'صعود في الجدول',
        message: arMsg,
        enSource: newRank === 1 ? 'New Leader!' : 'Rank Climb',
        enMessage: enMsg,
        timestamp: nowIso,
        classId: currentClass.id,
        className: currentClass.name,
        type: 'success',
      });
    } else {
      if (delta > 0) soundEngine.playPointUp();
      else soundEngine.playPointDown();

      if (target) {
        const runnerUp = newSorted[1];
        const gapToFirst = newLeader ? Math.max(0, newLeader.points - target.points) : 0;

        let arSource = 'تحديث مباشر';
        let arMsg = '';
        let enSource = 'Live Update';
        let enMsg = '';

        if (delta < 0 && leaderChanged && newLeader) {
          arSource = 'تغيير في القمة!';
          arMsg = `تراجع ${target.name} إلى ${target.points} نقطة — وأصبح ${newLeader.name} في الصدارة الآن برصيد ${newLeader.points} نقطة!`;
          enSource = 'Lead Change!';
          enMsg = `${target.name} dropped to ${target.points} pts — ${newLeader.name} now leads with ${newLeader.points} pts!`;
        } else if (delta < 0) {
          arSource = 'خصم نقاط';
          arMsg = `خُصم ${delta} من ${target.name} في ${arCat} — رصيده الآن ${target.points} نقطة في المركز #${newRank}.`;
          enSource = 'Deduction';
          enMsg = `${target.name} (${delta} in ${enCat}) now sits at ${target.points} pts in #${newRank}.`;
        } else if (newRank === 1) {
          const leadMargin = runnerUp ? target.points - runnerUp.points : 0;
          arSource = 'المتصدر';
          enSource = 'Class Leader';
          if (leadMargin === 0 && runnerUp) {
            arMsg = `اشتعلت القمة! ${target.name} و${runnerUp.name} يتقاسمان المركز الأول برصيد ${target.points} نقطة!`;
            enMsg = `All tied up at the top! ${target.name} & ${runnerUp.name} share #1 on ${target.points} pts!`;
          } else {
            arMsg = `${target.name} يعزّز الصدارة بإضافة +${delta} في ${arCat} — رصيده الآن ${target.points} نقطة!`;
            enMsg = `${target.name} extends the lead with +${delta} in ${enCat} — now on ${target.points} pts!`;
          }
        } else if (gapToFirst <= 2) {
          arSource = 'مطاردة القمة';
          enSource = 'Title Chase';
          if (gapToFirst === 0) {
            arMsg = `تعادل في الرصيد! ${target.name} تساوى مع المتصدر برصيد ${target.points} نقطة بعد تألقه في ${arCat}!`;
            enMsg = `Level on points! ${target.name} matched the leader at ${target.points} pts in ${enCat}!`;
          } else {
            arMsg = `منافسة قوية على القمة! ${target.name} وصل إلى ${target.points} نقطة — بفارق ${formatPointsCount(gapToFirst, 'ar', true)} فقط!`;
            enMsg = `Closing in fast! ${target.name} reaches ${target.points} pts — only ${formatPointsCount(gapToFirst, 'en')} off #1!`;
          }
        } else if (delta >= 3) {
          arSource = 'قفزة مميزة';
          arMsg = `أحسنت! ${target.name} حصل على +${delta} نقاط ورفع رصيده إلى ${target.points} نقطة (المركز #${newRank})!`;
          enSource = 'Big Surge';
          enMsg = `Huge boost! ${target.name} adds +${delta} pts to reach ${target.points} pts (#${newRank})!`;
        } else {
          arSource = 'تفاعل مباشر';
          arMsg = `${target.name} أضاف +${delta} في ${arCat} — رصيده الآن ${target.points} نقطة في المركز #${newRank}!`;
          enSource = 'Challenge Buzz';
          enMsg = `${target.name} scored +${delta} in ${enCat} — now at ${target.points} pts in #${newRank}!`;
        }

        generatedNews.push({
          id: `news-${Date.now()}-pt-${target.id}`,
          source: arSource,
          message: arMsg,
          enSource,
          enMessage: enMsg,
          timestamp: nowIso,
          classId: currentClass.id,
          className: currentClass.name,
          type: delta > 0 ? 'info' : 'warning',
        });
      }
    }

    setClasses((prev) =>
      prev.map((cls) => {
        if (cls.id !== currentClass.id) return cls;
        const existingNews = cls.news || [];
        let nextNews = existingNews;
        if (generatedNews.length > 0) {
          const newest = generatedNews[0];
          const prevTop = existingNews[0];
          const isSameStudentQuickEdit =
            prevTop &&
            prevTop.id.endsWith(`-pt-${studentId}`) &&
            newest.id.includes('-pt-') &&
            Date.now() - new Date(prevTop.timestamp).getTime() < 8000;

          nextNews = isSameStudentQuickEdit
            ? [newest, ...existingNews.slice(1)].slice(0, 60)
            : [newest, ...existingNews].slice(0, 60);
        }
        return {
          ...cls,
          students: nextStudents,
          news: nextNews,
        };
      })
    );
    setLastUpdateTick((t) => t + 1);
  };

  const handleQuickBonus = (studentId: string, amount: number) => {
    handleUpdatePoints(studentId, 'concentration', amount);
  };

  const handleUndo = () => {
    if (!undoAction) return;
    const restoredSorted = sortStandings(undoAction.previousStudents);
    const restoredLeader = restoredSorted[0];
    setClasses((prev) =>
      prev.map((cls) =>
        cls.id === undoAction.classId
          ? {
              ...cls,
              students: undoAction.previousStudents,
              news: restoredLeader
                ? [
                    {
                      id: `news-${Date.now()}-undo`,
                      source: 'تراجع',
                      message: `تم التراجع عن آخر خطوة — المتصدر الآن ${restoredLeader.name} برصيد ${restoredLeader.points} نقطة.`,
                      enSource: 'Undo',
                      enMessage: `Last edit undone — ${restoredLeader.name} leads with ${restoredLeader.points} pts.`,
                      timestamp: new Date().toISOString(),
                      classId: cls.id,
                      className: cls.name,
                      type: 'info' as const,
                    },
                    ...(cls.news || []).slice(1),
                  ].slice(0, 60)
                : (cls.news || []).slice(1),
            }
          : cls
      )
    );
    setUndoAction(null);
    setLastOvertake(null);
    setLastUpdateTick((t) => t + 1);
    soundEngine.playPointDown();
    showToast(s.toasts.undone, 'info');
  };

  const handleAddStudents = (names: string[]) => {
    if (!currentClass) return;
    let namesToAdd = names;
    let wasTrimmed = false;
    if (trialLimits?.isTrial) {
      const remaining = Math.max(0, trialLimits.maxStudents - currentClass.students.length);
      if (remaining <= 0) {
        setTrialUpgradeReason('students');
        return;
      }
      if (names.length > remaining) {
        namesToAdd = names.slice(0, remaining);
        wasTrimmed = true;
      }
    }
    const base = Date.now();
    const additions = namesToAdd.map((n, idx) =>
      hydrateStudent(
        {
          id: `${base}-${idx}`,
          name: n,
          previousRank: currentClass.students.length + idx + 1,
        },
        currentClass.students.length + idx
      )
    );
    setClasses((prev) =>
      prev.map((cls) =>
        cls.id === currentClass.id
          ? {
              ...cls,
              students: [...cls.students, ...additions],
              news: [
                {
                  id: `news-${base}-add`,
                  source: 'انضمام طلاب جدد',
                  message: `انضم ${additions.map((a) => a.name).join(' و ')} إلى قائمة ${cls.name}.`,
                  enSource: 'New Signings',
                  enMessage: `${additions.map((a) => a.name).join(', ')} joined ${cls.name}.`,
                  timestamp: new Date().toISOString(),
                  classId: cls.id,
                  className: cls.name,
                  type: 'info' as const,
                },
                ...(cls.news || []),
              ].slice(0, 60),
            }
          : cls
      )
    );
    setLastUpdateTick((t) => t + 1);
    if (wasTrimmed && trialLimits) {
      showToast(s.trial.studentsTrimmedToast(additions.length, trialLimits.maxStudents), 'info');
    } else {
      showToast(s.toasts.addedStudents(additions.length));
    }
  };

  const handleEditStudentName = (studentId: string, newName: string) => {
    if (!currentClass) return;
    setClasses((prev) =>
      prev.map((cls) =>
        cls.id === currentClass.id
          ? {
              ...cls,
              students: cls.students.map((st) =>
                st.id === studentId ? { ...st, name: newName } : st
              ),
            }
          : cls
      )
    );
    showToast(s.toasts.updated);
  };

  const handleDeleteStudent = (studentId: string) => {
    if (!currentClass) return;
    setUndoAction({
      description: 'delete',
      classId: currentClass.id,
      previousStudents: currentClass.students.map((st) => ({ ...st })),
    });
    setClasses((prev) =>
      prev.map((cls) =>
        cls.id === currentClass.id
          ? { ...cls, students: cls.students.filter((st) => st.id !== studentId) }
          : cls
      )
    );
    setLastUpdateTick((t) => t + 1);
    showToast(s.toasts.deleted, 'info');
  };

  const handleMoveStudent = (studentId: string, fromClassId: string, toClassId: string) => {
    if (!studentId || !fromClassId || !toClassId || fromClassId === toClassId) return;
    const sourceClass = classes.find((c) => c.id === fromClassId);
    const targetClass = classes.find((c) => c.id === toClassId);
    if (!sourceClass || !targetClass) return;

    const student = sourceClass.students.find((st) => st.id === studentId);
    if (!student) return;

    const nowIso = new Date().toISOString();
    const baseTs = Date.now();
    const movedStudent: Student = {
      ...student,
      previousRank: null,
      lastActivity: nowIso,
    };

    const leaveNews: NewsItem = {
      id: `news-${baseTs}-mv-out`,
      source: 'انتقال طالب',
      message: `تم نقل ${student.name} من ${sourceClass.name} إلى ${targetClass.name}.`,
      enSource: 'Class Transfer',
      enMessage: `${student.name} transferred from ${sourceClass.name} to ${targetClass.name}.`,
      timestamp: nowIso,
      classId: sourceClass.id,
      className: sourceClass.name,
      type: 'info',
    };

    const joinNews: NewsItem = {
      id: `news-${baseTs}-mv-in`,
      source: 'انضمام جديد',
      message: `انضم ${student.name} من ${sourceClass.name} برصيد ${student.points} نقطة!`,
      enSource: 'New Transfer',
      enMessage: `${student.name} joined from ${sourceClass.name} with ${student.points} pts!`,
      timestamp: nowIso,
      classId: targetClass.id,
      className: targetClass.name,
      type: 'success',
    };

    setClasses((prev) =>
      prev.map((cls) => {
        if (cls.id === fromClassId) {
          return {
            ...cls,
            students: cls.students.filter((st) => st.id !== studentId),
            news: [leaveNews, ...(cls.news || [])].slice(0, 60),
          };
        }
        if (cls.id === toClassId) {
          const alreadyExists = cls.students.some((st) => st.id === studentId);
          return {
            ...cls,
            students: alreadyExists ? cls.students : [...cls.students, movedStudent],
            news: [joinNews, ...(cls.news || [])].slice(0, 60),
          };
        }
        return cls;
      })
    );

    if (fromClassId === currentClass?.id) {
      if (matchHomePreselect === studentId) setMatchHomePreselect(null);
      if (matchAwayPreselect === studentId) setMatchAwayPreselect(null);
    }

    soundEngine.playPointUp();
    setLastUpdateTick((t) => t + 1);
    showToast(s.toasts.movedStudent(student.name, targetClass.name));
  };

  const handleCompleteMatch = (payload: {
    mode: '1v1' | 'teams';
    title: string;
    homeIds: string[];
    awayIds: string[];
    homeName: string;
    awayName: string;
    homeScore: number;
    awayScore: number;
    pointsAwarded: number;
  }) => {
    if (!currentClass) return;

    setUndoAction({
      description: 'match',
      classId: currentClass.id,
      previousStudents: currentClass.students.map((st) => ({ ...st })),
    });

    const winnerSide: MatchRecord['winnerSide'] =
      payload.homeScore > payload.awayScore
        ? 'home'
        : payload.awayScore > payload.homeScore
        ? 'away'
        : 'draw';

    const matchRecord: MatchRecord = {
      id: `match-${Date.now()}`,
      timestamp: new Date().toISOString(),
      mode: payload.mode,
      title: payload.title,
      homeName: payload.homeName,
      awayName: payload.awayName,
      homeScore: payload.homeScore,
      awayScore: payload.awayScore,
      pointsAwarded: payload.pointsAwarded,
      winnerSide,
    };

    const currentSorted = sortStandings(currentClass.students);
    const prevRankMap = new Map<string, number>();
    const prevPointsMap = new Map<string, number>();
    currentSorted.forEach((st, idx) => {
      prevRankMap.set(st.id, idx + 1);
      prevPointsMap.set(st.id, st.points);
    });

    const winnerName =
      winnerSide === 'home' ? payload.homeName : winnerSide === 'away' ? payload.awayName : '';
    const matchNews: NewsItem =
      winnerSide === 'draw'
        ? {
            id: `news-${Date.now()}-m`,
            source: 'نتيجة المسابقة',
            message: `تعادل ${payload.homeName} و${payload.awayName} بنتيجة ${payload.homeScore} - ${payload.awayScore}.`,
            enSource: 'Challenge Result',
            enMessage: `${payload.homeName} & ${payload.awayName} drew ${payload.homeScore} - ${payload.awayScore}.`,
            timestamp: new Date().toISOString(),
            classId: currentClass.id,
            className: currentClass.name,
            type: 'info',
          }
        : {
            id: `news-${Date.now()}-m`,
            source: 'نتيجة المسابقة',
            message: `فوز ${winnerName} بنتيجة ${payload.homeScore} - ${payload.awayScore} (+${payload.pointsAwarded} نقاط)!`,
            enSource: 'Challenge Result',
            enMessage: `${winnerName} won ${payload.homeScore} - ${payload.awayScore} (+${payload.pointsAwarded} pts)!`,
            timestamp: new Date().toISOString(),
            classId: currentClass.id,
            className: currentClass.name,
            type: 'warning',
          };

    const matchTimestamp = matchRecord.timestamp;
    const updatedStudents = currentClass.students.map((st) => {
      const isHome = payload.homeIds.includes(st.id);
      const isAway = payload.awayIds.includes(st.id);
      const baseRank = prevRankMap.get(st.id) ?? st.previousRank;
      if (!isHome && !isAway) return { ...st, previousRank: baseRank };

      let outcome: MatchOutcome = 'D';
      let bonus = 0;
      if (winnerSide === 'home') {
        outcome = isHome ? 'W' : 'L';
        bonus = isHome ? payload.pointsAwarded : 0;
      } else if (winnerSide === 'away') {
        outcome = isAway ? 'W' : 'L';
        bonus = isAway ? payload.pointsAwarded : 0;
      }

      const prevTotal = calculateTotalPoints(st);
      const nextStudent: Student = {
        ...st,
        previousRank: baseRank,
        competitionPoints: (st.competitionPoints || 0) + bonus,
        matchesPlayed: (st.matchesPlayed || 0) + 1,
        wins: (st.wins || 0) + (outcome === 'W' ? 1 : 0),
        draws: (st.draws || 0) + (outcome === 'D' ? 1 : 0),
        losses: (st.losses || 0) + (outcome === 'L' ? 1 : 0),
        goalsFor: (st.goalsFor || 0) + (isHome ? payload.homeScore : payload.awayScore),
        goalsAgainst: (st.goalsAgainst || 0) + (isHome ? payload.awayScore : payload.homeScore),
        form: [...(st.form || []), outcome].slice(-5),
        lastActivity: matchTimestamp,
      };
      nextStudent.points = calculateTotalPoints(nextStudent);
      const actualDelta = nextStudent.points - prevTotal;

      if (actualDelta !== 0) {
        const existingHistory = Array.isArray(st.history) ? st.history : [];
        const baseHistory: PointHistoryEntry[] =
          existingHistory.length === 0 && prevTotal > 0
            ? [
                {
                  id: `init-${st.id}-${Date.now()}`,
                  timestamp: st.lastActivity || matchTimestamp,
                  category: 'concentration',
                  delta: prevTotal,
                  beforePoints: 0,
                  afterPoints: prevTotal,
                  source: 'initial',
                },
              ]
            : existingHistory;

        const matchLabel = `${payload.homeName} (${payload.homeScore} - ${payload.awayScore}) ${payload.awayName}`;
        const entry: PointHistoryEntry = {
          id: `cmp-${matchRecord.id}-${st.id}`,
          timestamp: matchTimestamp,
          category: 'competitionPoints',
          delta: actualDelta,
          beforePoints: prevTotal,
          afterPoints: nextStudent.points,
          source: 'competition',
          note: `فوز في ${payload.title}: ${matchLabel}`,
          enNote: `Won ${payload.title}: ${matchLabel}`,
        };
        nextStudent.history = [...baseHistory, entry].slice(-250);
      }

      return nextStudent;
    });

    const newSorted = sortStandings(updatedStudents);
    const newRankMap = new Map<string, number>();
    newSorted.forEach((st, idx) => newRankMap.set(st.id, idx + 1));

    const changes: Record<string, StudentProgressDelta> = {};
    updatedStudents.forEach((st) => {
      const isHome = payload.homeIds.includes(st.id);
      const isAway = payload.awayIds.includes(st.id);
      if (!isHome && !isAway) return;
      const oldPoints = prevPointsMap.get(st.id) ?? st.points;
      changes[st.id] = {
        studentId: st.id,
        name: st.name,
        side: isHome ? 'home' : 'away',
        oldRank: prevRankMap.get(st.id) ?? 1,
        newRank: newRankMap.get(st.id) ?? 1,
        oldPoints,
        newPoints: st.points,
        pointsDelta: st.points - oldPoints,
      };
    });

    setClasses((prev) =>
      prev.map((cls) => {
        if (cls.id !== currentClass.id) return cls;
        return {
          ...cls,
          students: updatedStudents,
          matches: [matchRecord, ...(cls.matches || [])].slice(0, 30),
          news: [matchNews, ...(cls.news || [])].slice(0, 60),
        };
      })
    );

    setLastCompetitionImpact({
      id: matchRecord.id,
      timestamp: Date.now(),
      mode: payload.mode,
      homeName: payload.homeName,
      awayName: payload.awayName,
      homeScore: payload.homeScore,
      awayScore: payload.awayScore,
      winnerSide,
      winnerName,
      pointsAwarded: payload.pointsAwarded,
      changes,
    });

    setLastUpdateTick((t) => t + 1);
    if (winnerSide === 'draw') {
      showToast(s.toasts.matchDraw, 'info');
    } else {
      showToast(s.toasts.matchWin(winnerName, payload.pointsAwarded));
    }

    handleSelectTab('standings');
  };

  const handleSendToMatch = (studentId: string, side: 'home' | 'away') => {
    if (trialLimits?.isTrial) {
      setTrialUpgradeReason('match');
      return;
    }
    const classStudents = currentClass?.students || [];
    if (side === 'home') {
      setMatchHomePreselect(studentId);
      const validAway =
        matchAwayPreselect &&
        matchAwayPreselect !== studentId &&
        classStudents.some((st) => st.id === matchAwayPreselect)
          ? matchAwayPreselect
          : classStudents.find((st) => st.id !== studentId)?.id || null;
      setMatchAwayPreselect(validAway);
    } else {
      setMatchAwayPreselect(studentId);
      const validHome =
        matchHomePreselect &&
        matchHomePreselect !== studentId &&
        classStudents.some((st) => st.id === matchHomePreselect)
          ? matchHomePreselect
          : classStudents.find((st) => st.id !== studentId)?.id || null;
      setMatchHomePreselect(validHome);
    }
    setMatchPreselectNonce((n) => n + 1);
    handleSelectTab('match');
  };

  const handleEditClass = (newName: string, newPassword?: string) => {
    if (!currentClass) return;
    setClasses((prev) =>
      prev.map((cls) =>
        cls.id === currentClass.id
          ? {
              ...cls,
              name: newName,
              password:
                trialLimits?.isTrial
                  ? cls.password
                  : newPassword !== undefined
                  ? newPassword
                  : cls.password,
            }
          : cls
      )
    );
    showToast(s.toasts.updated);
  };

  const handleDeleteClass = (classId: string) => {
    const target = classes.find((c) => c.id === classId);
    if (!target) return;
    const archivedRecord: DeletedClassRecord = {
      id: target.id,
      deletedAt: new Date().toISOString(),
      classRoom: target,
    };
    setClasses((prev) => prev.filter((c) => c.id !== classId));
    setDeletedClasses((prev) => [
      archivedRecord,
      ...prev.filter((item) => item.id !== target.id),
    ]);
    if (currentClassId === classId) setCurrentClassId(null);
    soundEngine.playPointDown();
    showToast(s.toasts.classMovedToTrash(target.name), 'info');
  };

  const handleRestoreDeletedClass = (deletedId: string) => {
    if (trialLimits?.isTrial && classes.length >= trialLimits.maxClasses) {
      setTrialUpgradeReason('classes');
      return;
    }
    const targetRecord = deletedClasses.find((item) => item.id === deletedId);
    if (!targetRecord) return;
    const existingIds = new Set(classes.map((c) => c.id));
    const hydratedClass = hydrateClass(targetRecord.classRoom, 0);
    const trimmedStudents = trialLimits?.isTrial
      ? hydratedClass.students.slice(0, trialLimits.maxStudents)
      : hydratedClass.students;
    const restoredClass: ClassRoom = existingIds.has(hydratedClass.id)
      ? {
          ...hydratedClass,
          students: trimmedStudents,
          id: `${hydratedClass.id}-restored-${Date.now()}`,
        }
      : { ...hydratedClass, students: trimmedStudents };

    setDeletedClasses((prev) => prev.filter((item) => item.id !== deletedId));
    setClasses((prev) => [restoredClass, ...prev]);
    setCurrentClassId(restoredClass.id);
    soundEngine.playPointUp();
    showToast(s.toasts.classRestored(restoredClass.name));
  };

  const handlePermanentDeleteClass = (deletedId: string) => {
    setDeletedClasses((prev) => prev.filter((item) => item.id !== deletedId));
    showToast(s.toasts.classDeletedForever, 'info');
  };

  const downloadBackupJson = useCallback(
    (
      showSavedToast = true,
      overrideClasses?: ClassRoom[],
      overrideActiveId?: string | null,
      overrideDeletedClasses?: DeletedClassRecord[],
      overrideFilename?: string
    ) => {
      if (__PPT_BUILD_TRIAL__ || trialLimits?.disableBackupExport) {
        setTrialUpgradeReason('backup');
        return;
      }
      const payload = buildBackupSnapshot(
        overrideClasses ?? classes,
        overrideActiveId !== undefined ? overrideActiveId : currentClass?.id || currentClassId,
        overrideDeletedClasses ?? deletedClasses
      );
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = overrideFilename || toBackupFilename(backupName);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (showSavedToast) {
        showToast(s.toasts.exported);
      }
    },
    [
      buildBackupSnapshot,
      classes,
      deletedClasses,
      currentClass?.id,
      currentClassId,
      backupName,
      showToast,
      s.toasts.exported,
      trialLimits?.disableBackupExport,
    ]
  );

  const handleExportJson = () => {
    if (__PPT_BUILD_TRIAL__ || trialLimits?.disableBackupExport) {
      setTrialUpgradeReason('backup');
      return;
    }
    downloadBackupJson(true);
  };

  const getSuggestedBackupFilename = () => toBackupFilename(backupName);

  const markJustSaved = () => {
    setJustSavedWorkspace(true);
    if (savedIndicatorTimerRef.current) {
      window.clearTimeout(savedIndicatorTimerRef.current);
    }
    savedIndicatorTimerRef.current = window.setTimeout(() => {
      setJustSavedWorkspace(false);
    }, 1800);
  };

  const handlePickFolderOrFile = async () => {
    if (__PPT_BUILD_TRIAL__ || trialLimits?.disableBackupExport) {
      setTrialUpgradeReason('backup');
      return;
    }
    if (!backupKey) return;
    const { handle, blockedByOrigin } = await pickAndSaveBackupHandle(
      backupKey,
      getSuggestedBackupFilename()
    );
    if (handle) {
      if (handle.name) {
        const chosenName = sanitizeBackupName(handle.name);
        backupNameRef.current = chosenName;
        setBackupName(chosenName);
      }
      backupHandleRef.current = handle;
      const snap = buildBackupSnapshot(classes, currentClass?.id || currentClassId);
      const res = await persistOfflineSnapshotSilently(
        backupKey,
        snap,
        handle,
        true,
        sameFolderBridgeRef.current
      );
      setBackupFileLinked(res.wroteDisk);
      if (res.wroteDisk) {
        setBackupMode('handle');
        setLastDiskSaveAt(Date.now());
      }
      markJustSaved();
      showToast(s.toasts.sameFolderConnected);
      setIsBackupCenterOpen(false);
    } else if (blockedByOrigin) {
      const snap = buildBackupSnapshot(classes, currentClass?.id || currentClassId);
      await persistOfflineSnapshotSilently(
        backupKey,
        snap,
        null,
        false,
        sameFolderBridgeRef.current
      );
      markJustSaved();
      showToast(s.toasts.backupSavedBrowserOnly, 'info');
    }
  };

  const handleResumeHandlePermission = async () => {
    if (!backupKey || !backupHandleRef.current) return;
    const snap = buildBackupSnapshot(classes, currentClass?.id || currentClassId);
    const res = await persistOfflineSnapshotSilently(
      backupKey,
      snap,
      backupHandleRef.current,
      true,
      sameFolderBridgeRef.current
    );
    if (res.wroteDisk) {
      setBackupFileLinked(true);
      setBackupMode('handle');
      setLastDiskSaveAt(Date.now());
      markJustSaved();
      showToast(s.toasts.backupSaved);
      setIsBackupCenterOpen(false);
    }
  };

  const handleClearDiskHandle = async () => {
    if (!backupKey) return;
    await clearSavedBackupHandle(backupKey);
    backupHandleRef.current = null;
    setBackupFileLinked(false);
    setBackupMode(sameFolderBridgeRef.current ? 'same-folder' : 'browser-only');
    showToast(s.toasts.unlinkedDiskFile, 'info');
  };

  const handleLinkOfflineBackup = async () => {
    if (__PPT_BUILD_TRIAL__ || trialLimits?.disableBackupExport) {
      setTrialUpgradeReason('backup');
      return;
    }
    if (!backupKey) return;
    if (backupMode === 'needs-permission' && backupHandleRef.current) {
      await handleResumeHandlePermission();
      return;
    }
    if (sameFolderBridgeRef.current) {
      const snap = buildBackupSnapshot(classes, currentClass?.id || currentClassId);
      const res = await persistOfflineSnapshotSilently(
        backupKey,
        snap,
        backupHandleRef.current,
        false,
        true
      );
      if (res.wroteDisk) setLastDiskSaveAt(Date.now());
      markJustSaved();
    }
    setIsBackupFirstClassPrompt(false);
    setIsBackupCenterOpen(true);
  };

  const handleManualSaveWorkspace = async () => {
    const resolvedActiveId = currentClass?.id || currentClassId || classes[0]?.id || null;
    try {
      localStorage.setItem(classesStorageKey, JSON.stringify(classes));
      localStorage.setItem(deletedClassesStorageKey, JSON.stringify(deletedClasses));
      localStorage.setItem(STORAGE_KEY_UI_STYLE, uiStyle);
      localStorage.setItem(STORAGE_KEY_COLOR_MODE, colorMode);
      localStorage.setItem(STORAGE_KEY_BACKUP_NAME, backupName);
      if (resolvedActiveId) {
        localStorage.setItem(activeIdStorageKey, resolvedActiveId);
      }
      if (backupKey) markLocalSnapshotUpdatedAt(backupKey);
    } catch {
      // ignore
    }

    if (!backupKey) {
      markJustSaved();
      showToast(s.toasts.backupSavedBrowserOnly);
      return;
    }

    const snap = buildBackupSnapshot(classes, resolvedActiveId, deletedClasses);

    // Always persist silently to IndexedDB (+ active explicit disk handle / local bridge if linked).
    // Never trigger unexpected file downloads or extra per-user JSON files on Save clicks.
    const useBridge = sameFolderBridgeRef.current;
    const res = await persistOfflineSnapshotSilently(
      backupKey,
      snap,
      backupHandleRef.current,
      Boolean(backupHandleRef.current),
      useBridge
    );

    if (res.wroteDisk) {
      setBackupFileLinked(true);
      if (sameFolderBridgeRef.current) setBackupMode('same-folder');
      else if (backupHandleRef.current) setBackupMode('handle');
      setLastDiskSaveAt(Date.now());
    }
    markJustSaved();
    showToast(s.toasts.backupSaved);
  };

  const handleImportJson = (file: File) => {
    if (__PPT_BUILD_TRIAL__ || trialLimits?.disableBackupExport) {
      setTrialUpgradeReason('backup');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        const rawList = Array.isArray(parsed)
          ? parsed
          : parsed && typeof parsed === 'object' && Array.isArray(parsed.classes)
          ? parsed.classes
          : null;
        if (!rawList) {
          showToast(s.toasts.invalidFile, 'danger');
          return;
        }
        const hydrated: ClassRoom[] = rawList.map((c: Partial<ClassRoom>, idx: number) =>
          hydrateClass(c, idx)
        );
        const activeIdSet = new Set(hydrated.map((c) => c.id));
        const rawDeletedList =
          parsed && typeof parsed === 'object' && Array.isArray(parsed.deletedClasses)
            ? parsed.deletedClasses
            : [];
        const hydratedDeleted = rawDeletedList
          .map((item: unknown, idx: number) => hydrateDeletedClassRecord(item, idx))
          .filter(
            (item: DeletedClassRecord | null): item is DeletedClassRecord =>
              Boolean(item && !activeIdSet.has(item.classRoom.id))
          );

        setClasses(hydrated);
        setDeletedClasses(hydratedDeleted);
        if (parsed && typeof parsed === 'object' && typeof parsed.activeClassId === 'string') {
          setCurrentClassId(parsed.activeClassId);
        } else if (hydrated.length > 0) {
          setCurrentClassId(hydrated[0].id);
        } else {
          setCurrentClassId(null);
        }
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          applySettingsFromSnapshot(parsed as Partial<OfflineBackupSnapshot>);
        }
        showToast(s.toasts.importedClasses(hydrated.length));
      } catch {
        showToast(s.toasts.readFileError, 'danger');
      }
    };
    reader.readAsText(file);
  };

  const handleClearNews = () => {
    if (!currentClass) return;
    setClasses((prev) =>
      prev.map((cls) => (cls.id === currentClass.id ? { ...cls, news: [] } : cls))
    );
    showToast(s.toasts.clearedNews, 'info');
  };

  if (isOfflineBundle && (!offlineLicense || offlineTampered || offlineRuntimeTampered || offlineExpiredLock)) {
    const isTamperState = !offlineLicense || offlineTampered || offlineRuntimeTampered;
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#07020c] text-white p-6">
        <div className="w-full max-w-md rounded-2xl bg-[#13051e] border-2 border-[#ff2882] p-8 text-center space-y-5 shadow-[0_28px_90px_rgba(0,0,0,0.85)]">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#ff2882]/15 border border-[#ff2882]/50 flex items-center justify-center text-[#ff2882]">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-white">
            {isTamperState ? s.auth.offlineTamperedTitle : s.auth.sessionExpiredTitle}
          </h1>
          <p className="text-sm font-semibold text-white/75 leading-relaxed">
            {isTamperState ? s.auth.offlineTamperedMessage : s.auth.sessionExpiredMessage}
          </p>
          {!isTamperState && offlineLicense?.trial?.isTrial && (
            <div className="pt-2 space-y-2.5">
              <p className="text-xs font-bold text-amber-300">{s.trial.contactCta}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <a
                  href="https://www.facebook.com/pptco/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg bg-[#1877f2] text-white text-xs font-black inline-flex items-center gap-1.5"
                >
                  <span>{s.footer.facebookLabel}</span>
                </a>
                <a
                  href="https://wa.me/201021322693"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg bg-[#25D366] text-[#072613] text-xs font-black inline-flex items-center gap-1.5"
                >
                  <span>{s.footer.whatsappLabel}:</span>
                  <span dir="ltr" className="font-mono-nums">
                    01021322693
                  </span>
                </a>
              </div>
            </div>
          )}
          <div className="pt-2 flex justify-center">
            <img
              src={offlineLicense?.pptLogoSrc || PPT_LOGO_URL}
              alt={s.footer.producedBy}
              className="h-8 w-auto max-w-[90px] object-contain logo-on-dark"
            />
          </div>
        </div>
      </div>
    );
  }

  if (!isOfflineBundle && !teacherSession) {
    return (
      <>
        <TeacherLoginGate
          lang={lang}
          onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
          uiStyle={uiStyle}
          onChangeUiStyle={setUiStyle}
          colorMode={colorMode}
          onChangeColorMode={setColorMode}
          initialExpiredNotice={sessionExpiredNotice}
          onLoginSuccess={(session) => {
            setSessionExpiredNotice(false);
            setTeacherSession(session);
          }}
        />
        <SplashIntro
          isVisible={showSplash}
          onFinish={() => setShowSplash(false)}
          lang={lang}
        />
      </>
    );
  }

  const activeTeacherBadge = offlineLicense
    ? {
        fullName: offlineLicense.fullName,
        expiresAt: offlineLicense.expiresAt,
        isOffline: true,
      }
    : teacherSession
    ? {
        fullName: teacherSession.teacher.fullName,
        expiresAt: teacherSession.teacher.expiresAt,
        isOffline: false,
        onLogout: () => {
          setTeacherSession(null);
          setSessionExpiredNotice(false);
        },
      }
    : null;

  const commandSortedStudents = currentClass ? sortStandings(currentClass.students) : [];
  const commandMaxPts =
    commandSortedStudents.length > 0 ? Math.max(commandSortedStudents[0].points, 1) : 1;

  const activeTabView = (
    <AnimatePresence mode="wait">
      <motion.div
        key={`${uiStyle}-${activeTab}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      >
        {activeTab === 'points' && (
          <PointsBoard
            uiStyle={uiStyle}
            currentClass={currentClass}
            classes={classes}
            deletedClassesCount={deletedClasses.length}
            onOpenClassesTab={() => handleSelectTab('studio')}
            lastOvertake={lastOvertake}
            onUpdatePoints={handleUpdatePoints}
            onQuickBonus={handleQuickBonus}
            onAddStudentClick={openAddStudentsModal}
            onEditStudentClick={(student) => setEditingStudent(student)}
            onDeleteStudent={handleDeleteStudent}
            onMoveStudent={handleMoveStudent}
            onCreateDemoClass={handleCreateDemoClass}
            onCreateClassClick={openCreateClassModal}
            onImportJson={handleImportJson}
            lang={lang}
          />
        )}

        {activeTab === 'standings' && (
          <StandingsTable
            uiStyle={uiStyle}
            currentClass={currentClass}
            onUpdatePoints={handleUpdatePoints}
            onSendToMatch={handleSendToMatch}
            onOpenStudentStatement={(studentId) => {
              if (trialLimits?.isTrial) {
                setTrialUpgradeReason('statement');
                return;
              }
              setStatementStudentId(studentId);
              setIsStatementOpen(true);
            }}
            competitionImpact={lastCompetitionImpact}
            onDismissImpact={() => setLastCompetitionImpact(null)}
            lang={lang}
          />
        )}

        {activeTab === 'match' && (
          <LiveMatchArena
            uiStyle={uiStyle}
            currentClass={currentClass}
            preselectedHomeId={matchHomePreselect}
            preselectedAwayId={matchAwayPreselect}
            preselectNonce={matchPreselectNonce}
            onChangeMatchPlayers={(nextHome, nextAway) => {
              setMatchHomePreselect(nextHome || null);
              setMatchAwayPreselect(nextAway || null);
            }}
            onCompleteMatch={handleCompleteMatch}
            lang={lang}
          />
        )}

        {activeTab === 'draw' && (
          <RandomDrawStage
            uiStyle={uiStyle}
            currentClass={currentClass}
            onAwardStudent={(studentId, cat, amount) => {
              handleUpdatePoints(studentId, cat, amount, 'draw');
              showToast(`+${amount}`);
            }}
            onSendToMatch={handleSendToMatch}
            lang={lang}
          />
        )}

        {activeTab === 'studio' && (
          <NewsAndClassesView
            uiStyle={uiStyle}
            classes={classes}
            deletedClasses={deletedClasses}
            currentClass={currentClass}
            onSelectClass={handleSelectClass}
            onCreateClassClick={openCreateClassModal}
            onEditCurrentClassClick={() => setIsEditClassOpen(true)}
            onDeleteClass={handleDeleteClass}
            onRestoreDeletedClass={handleRestoreDeletedClass}
            onPermanentDeleteClass={handlePermanentDeleteClass}
            onMoveStudent={handleMoveStudent}
            onCreateDemoClass={handleCreateDemoClass}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            lang={lang}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );

  const shellHeaderAndChrome = (
    <>
      <TopBar
        uiStyle={uiStyle}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        lang={lang}
        appLogoSrc={offlineLicense?.appLogoSrc}
        lockedTabs={trialLimits?.isTrial ? { match: true } : undefined}
      />

      <WorkspaceToolbar
        uiStyle={uiStyle}
        classes={classes}
        currentClass={currentClass}
        onSelectClass={handleSelectClass}
        onCreateClassClick={openCreateClassModal}
        onChangeUiStyle={handleChangeUiStyle}
        colorMode={colorMode}
        onChangeColorMode={setColorMode}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        undoAction={undoAction}
        onUndo={handleUndo}
        onOpenHelp={() => setIsHelpOpen(true)}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
        autoSpotlight={autoSpotlight}
        onToggleAutoSpotlight={handleToggleAutoSpotlight}
        onTriggerSpotlight={() => triggerSpotlight(true)}
        timerViewMode={timerViewMode}
        timerRunning={timerRunning}
        timerSecondsLeft={timerSecondsLeft}
        onOpenTimer={() => {
          if (trialLimits?.isTrial) {
            setTrialUpgradeReason('timer');
            return;
          }
          setTimerViewMode((m) =>
            m === 'closed' ? 'fullscreen' : m === 'corner' ? 'fullscreen' : 'closed'
          );
        }}
        teacherBadge={activeTeacherBadge}
        onSaveWorkspace={handleManualSaveWorkspace}
        justSaved={justSavedWorkspace}
        onOpenStatement={() => {
          if (trialLimits?.isTrial) {
            setTrialUpgradeReason('statement');
            return;
          }
          setStatementStudentId(null);
          setIsStatementOpen(true);
        }}
        offlineBackup={
          backupKey
            ? {
                linked: backupFileLinked,
                mode: backupMode,
                onLinkOrExport: handleLinkOfflineBackup,
              }
            : null
        }
        trialLocks={
          trialLimits?.isTrial
            ? {
                timer: true,
                statement: true,
                spotlight: true,
                themes: true,
                backup: trialLimits.disableBackupExport,
              }
            : undefined
        }
        onLockedThemes={() => setTrialUpgradeReason('themes')}
      />

      <NewsTicker
        uiStyle={uiStyle}
        currentClass={currentClass}
        lastUpdateTick={lastUpdateTick}
        onClearNews={handleClearNews}
        lang={lang}
      />

      {trialLimits?.isTrial && (
        <div className="w-full px-4 sm:px-8 py-2 bg-amber-500/12 border-b border-amber-400/35 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/45 text-amber-300 font-black inline-flex items-center gap-1 shrink-0">
              <Sparkles className="w-3 h-3" />
              <span>{s.trial.badgeLabel}</span>
            </span>
            <span className="font-bold text-[var(--text-primary)] truncate">
              {s.trial.bannerSummary(trialLimits.maxClasses, trialLimits.maxStudents)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTrialUpgradeReason('general')}
            className="h-7 px-3 rounded-lg bg-amber-400 text-[#1b1200] font-black text-[11px] inline-flex items-center gap-1 hover:opacity-95 cursor-pointer shrink-0"
          >
            <Sparkles className="w-3 h-3" />
            <span>{s.trial.upgradeButton}</span>
          </button>
        </div>
      )}
    </>
  );

  return (
    <div
      className={`min-h-screen flex ${
        uiStyle === 'classic' ? 'flex-col lg:flex-row' : 'flex-col'
      } bg-[var(--bg-canvas)] text-[var(--text-primary)]`}
    >
      {/* CLASSIC LEDGER: Dedicated Desktop Sidebar Navigation Rail */}
      {uiStyle === 'classic' && (
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-e-2 border-[var(--epl-emerald)]/25 bg-[var(--bg-surface)] sticky top-0 h-screen z-40">
          <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center gap-3">
            <img
              src={offlineLicense?.appLogoSrc || APP_LOGO_URL}
              alt={s.appTitle}
              referrerPolicy="no-referrer"
              className="h-9 w-auto max-w-[110px] object-contain logo-adaptive shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display font-black text-base text-[var(--text-primary)] truncate">
                {s.appTitle}
              </div>
              <div className="text-[11px] font-bold text-[var(--epl-emerald)] truncate">
                {s.toolbar.uiStyles.classic.name}
              </div>
            </div>
          </div>

          {currentClass && (
            <div className="mx-3.5 mt-3.5 px-3.5 py-2.5 rounded-sm border border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-0.5">
              <div className="text-[10px] font-bold text-[var(--text-muted)]">
                {s.toolbar.currentClassLabel}
              </div>
              <div className="font-display font-black text-sm text-[var(--text-primary)] truncate">
                {currentClass.name}
              </div>
              <div className="font-mono-nums text-[11px] font-bold text-[var(--epl-emerald)]">
                {s.standings.studentsCount(currentClass.students.length)}
              </div>
            </div>
          )}

          <nav aria-label={s.navAriaLabel} className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
            {TAB_ITEMS.map(({ id: tabId, Icon }, idx) => {
              const isActive = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => handleSelectTab(tabId)}
                  className={`w-full h-11 px-3.5 rounded-sm text-sm font-black flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer transition-colors border ${
                    isActive
                      ? 'bg-[var(--epl-plum)] text-white border-[var(--epl-emerald)]'
                      : 'bg-transparent border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{s.tabs[tabId]}</span>
                  </span>
                  <span className="font-mono-nums text-[10px] opacity-65">0{idx + 1}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-3.5 border-t border-[var(--border-hairline)] space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setColorMode(isDark ? 'light' : 'dark')}
                className="h-9 px-2.5 rounded-sm border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[var(--epl-plum)]" />
                )}
                <span>{s.toolbar.colorModes[isDark ? 'light' : 'dark']}</span>
              </button>

              <button
                type="button"
                onClick={handleManualSaveWorkspace}
                className="h-9 px-2.5 rounded-sm bg-[var(--accent-solid)] text-[var(--accent-ink)] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {justSavedWorkspace ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{justSavedWorkspace ? s.toolbar.savedButton : s.toolbar.saveButton}</span>
              </button>
            </div>

            {activeTeacherBadge && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs">
                <span className="font-bold text-[var(--text-primary)] truncate">
                  {activeTeacherBadge.fullName}
                </span>
                {activeTeacherBadge.onLogout && (
                  <button
                    type="button"
                    onClick={activeTeacherBadge.onLogout}
                    aria-label={s.auth.logoutButton}
                    className="text-[var(--text-muted)] hover:text-[var(--epl-crimson)] cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {shellHeaderAndChrome}

        <main
          className={`flex-1 w-full ${
            uiStyle === 'command'
              ? 'px-3 sm:px-6 py-4'
              : uiStyle === 'ps5'
              ? 'px-4 sm:px-8 py-6 max-w-7xl mx-auto'
              : 'px-4 sm:px-8 py-6'
          } ${timerViewMode === 'corner' ? 'pb-28' : ''}`}
        >
          {uiStyle === 'command' ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-8 2xl:col-span-9 min-w-0">{activeTabView}</div>

              {/* COMMAND SPLIT: Sticky Live Standings + Event Telemetry Dock */}
              <aside className="hidden xl:flex xl:col-span-4 2xl:col-span-3 flex-col gap-4 sticky top-20 max-h-[calc(100vh-5.75rem)] overflow-y-auto">
                <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
                  <div className="px-3.5 py-2.5 bg-[var(--broadcast-header)] text-white flex items-center justify-between gap-2">
                    <span className="font-display font-black text-xs sm:text-sm">
                      {s.toolbar.commandDockStandings}
                    </span>
                    {currentClass && (
                      <span className="font-mono-nums text-[11px] font-black text-[var(--broadcast-accent)]">
                        {currentClass.students.length} {s.toolbar.commandDockTotalStudents}
                      </span>
                    )}
                  </div>

                  {commandSortedStudents.length === 0 ? (
                    <div className="p-4 text-xs font-semibold text-[var(--text-muted)] text-center">
                      {s.pointsBoard.noStudents}
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border-hairline)] max-h-[380px] overflow-y-auto">
                      {commandSortedStudents.slice(0, 14).map((st, idx) => {
                        const rank = idx + 1;
                        const pct = Math.round((st.points / commandMaxPts) * 100);
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleSelectTab('standings')}
                            className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-start hover:bg-[var(--bg-elevated)] cursor-pointer ${
                              rank === 1 ? 'bg-[var(--epl-emerald)]/10' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <span className="font-mono-nums text-xs font-black w-5 text-center text-[var(--epl-emerald)] shrink-0">
                                {rank}
                              </span>
                              <ClubCrest student={st} size="sm" />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-black text-[var(--text-primary)] truncate">
                                  {st.name}
                                </div>
                                <div className="w-full h-1 bg-[var(--bg-subtle)] mt-1 overflow-hidden">
                                  <div
                                    className="h-full bg-[var(--epl-emerald)]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                            <span className="font-mono-nums text-sm font-black text-[var(--epl-emerald)] shrink-0">
                              {st.points}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {currentClass && (currentClass.news || []).length > 0 && (
                  <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
                    <div className="px-3.5 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center gap-2">
                      <Activity className="w-3.5 h-3.5 text-[var(--epl-emerald)] shrink-0" />
                      <span className="font-display font-black text-xs text-[var(--text-primary)]">
                        {s.toolbar.commandDockActivity}
                      </span>
                    </div>
                    <div className="divide-y divide-[var(--border-hairline)]">
                      {(currentClass.news || []).slice(0, 5).map((item) => (
                        <div key={item.id} className="px-3.5 py-2 space-y-0.5">
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="font-black text-[var(--epl-emerald)]">
                              {lang === 'en' ? item.enSource || item.source : item.source}
                            </span>
                            <span className="font-mono-nums text-[var(--text-muted)]">
                              {formatRelativeTime(item.timestamp, lang)}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                            {lang === 'en' ? item.enMessage || item.message : item.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </aside>
            </div>
          ) : (
            activeTabView
          )}
        </main>

      <footer className="w-full border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-4 sm:px-8 py-3.5">
        <div className="w-full flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 font-display font-bold text-[var(--text-primary)]">
            <img
              src={offlineLicense?.pptLogoSrc || PPT_LOGO_URL}
              alt={s.footer.producedBy}
              referrerPolicy="no-referrer"
              className="h-7 w-auto max-w-[80px] object-contain logo-adaptive shrink-0"
            />
            <span>{s.footer.producedBy}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://www.facebook.com/pptco/"
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-md bg-[#1877f2] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
            >
              <span>{s.footer.facebookLabel}</span>
            </a>
            <a
              href="https://wa.me/201021322693"
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-md bg-[#25D366] text-[#072613] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
            >
              <span>{s.footer.whatsappLabel}:</span>
              <span dir="ltr" className="font-mono-nums font-black">
                01021322693
              </span>
            </a>
          </div>
        </div>
      </footer>

      {/* Close Classic flex-1 shell wrapper */}
      </div>

      {/* Animated TV Broadcast Startup Intro */}
      <SplashIntro
        isVisible={showSplash}
        onFinish={() => setShowSplash(false)}
        lang={lang}
        appLogoSrc={offlineLicense?.appLogoSrc}
        pptLogoSrc={offlineLicense?.pptLogoSrc}
      />

      {/* Global TV Broadcast Activity Timer Overlay */}
      <ActivityTimerOverlay
        viewMode={timerViewMode}
        onChangeViewMode={setTimerViewMode}
        totalSeconds={timerTotalSeconds}
        secondsLeft={timerSecondsLeft}
        isRunning={timerRunning}
        label={timerLabel}
        onChangeLabel={setTimerLabel}
        onSelectPreset={(sec) => {
          setTimerRunning(false);
          setTimerTotalSeconds(sec);
          setTimerSecondsLeft(sec);
        }}
        onAdjustDuration={(deltaSec) => {
          setTimerSecondsLeft((prev) => {
            const next = Math.max(0, prev + deltaSec);
            if (!timerRunning && deltaSec > 0 && next > timerTotalSeconds) {
              setTimerTotalSeconds(next);
            }
            return next;
          });
        }}
        onToggleRunning={() => {
          if (!timerRunning && timerSecondsLeft === 0) {
            setTimerSecondsLeft(timerTotalSeconds);
          }
          if (!timerRunning) soundEngine.playWhistle();
          setTimerRunning((r) => !r);
        }}
        onReset={() => {
          setTimerRunning(false);
          setTimerSecondsLeft(timerTotalSeconds);
        }}
        lang={lang}
        appLogoSrc={offlineLicense?.appLogoSrc}
      />

      {/* TV Broadcast Spotlight Overlay */}
      <BroadcastSpotlight
        spotlight={activeSpotlight}
        lang={lang}
        durationMs={SPOTLIGHT_DURATION_MS}
        autoSpotlight={autoSpotlight}
        onToggleAutoSpotlight={handleToggleAutoSpotlight}
        onDismiss={() => setActiveSpotlight(null)}
        onNextSpotlight={() => triggerSpotlight(true)}
      />

      <CreateClassModal
        isOpen={isCreateClassOpen}
        onClose={() => setIsCreateClassOpen(false)}
        onCreate={handleCreateClass}
        lang={lang}
        hasLinkedJsonFile={
          Boolean(backupHandleRef.current) ||
          backupMode === 'handle' ||
          backupMode === 'needs-permission'
        }
        linkedBackupFilename={backupHandleRef.current?.name || toBackupFilename(backupName)}
        isExeSameFolderMode={Boolean(
          typeof window !== 'undefined' && window.__PPT_EXE_MODE__ && backupMode === 'same-folder'
        )}
        trialMaxStudents={trialLimits?.isTrial ? trialLimits.maxStudents : undefined}
        trialDisableBackup={Boolean(trialLimits?.disableBackupExport)}
        trialLockPassword={Boolean(trialLimits?.isTrial)}
      />

      <AddStudentsModal
        isOpen={isAddStudentsOpen}
        onClose={() => setIsAddStudentsOpen(false)}
        onAdd={handleAddStudents}
        lang={lang}
        remainingSlots={
          trialLimits?.isTrial && currentClass
            ? Math.max(0, trialLimits.maxStudents - currentClass.students.length)
            : undefined
        }
        trialMaxStudents={trialLimits?.isTrial ? trialLimits.maxStudents : undefined}
      />

      <EditStudentModal
        student={editingStudent}
        onClose={() => setEditingStudent(null)}
        onSave={handleEditStudentName}
        lang={lang}
      />

      <EditClassModal
        classroom={currentClass}
        isOpen={isEditClassOpen}
        onClose={() => setIsEditClassOpen(false)}
        onSave={handleEditClass}
        lang={lang}
        trialLockPassword={Boolean(trialLimits?.isTrial)}
      />

      <PasswordPromptModal
        classroom={passwordTargetClass}
        onClose={() => setPasswordTargetClass(null)}
        onUnlock={(id) => {
          setCurrentClassId(id);
          showToast(s.toasts.unlockedClass);
        }}
        lang={lang}
      />

      <HelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        lang={lang}
        pptLogoSrc={offlineLicense?.pptLogoSrc}
      />

      <BackupCenterModal
        isOpen={isBackupCenterOpen && !trialLimits?.disableBackupExport}
        onClose={() => {
          setIsBackupCenterOpen(false);
          setIsBackupFirstClassPrompt(false);
        }}
        lang={lang}
        mode={backupMode}
        backupName={backupName}
        onChangeBackupName={(name) => setBackupName(normalizeBackupName(name, activeUsername))}
        backupFilename={toBackupFilename(backupName)}
        lastSavedAt={lastDiskSaveAt}
        canPickDirectory={canPickBackupFile()}
        isFirstClassPrompt={isBackupFirstClassPrompt}
        onPickFolderOrFile={handlePickFolderOrFile}
        onResumePermission={handleResumeHandlePermission}
        onClearDiskHandle={handleClearDiskHandle}
        onSaveNow={async () => {
          await handleManualSaveWorkspace();
          setIsBackupCenterOpen(false);
          setIsBackupFirstClassPrompt(false);
        }}
        onExportJson={() => {
          handleExportJson();
          setIsBackupCenterOpen(false);
          setIsBackupFirstClassPrompt(false);
        }}
        onImportJson={handleImportJson}
      />

      <TrialUpgradeModal
        isOpen={Boolean(trialUpgradeReason)}
        reason={trialUpgradeReason || 'general'}
        maxClasses={trialLimits?.maxClasses ?? 1}
        maxStudents={trialLimits?.maxStudents ?? 6}
        disableBackupExport={Boolean(trialLimits?.disableBackupExport)}
        onClose={() => setTrialUpgradeReason(null)}
        lang={lang}
        pptLogoSrc={offlineLicense?.pptLogoSrc}
      />

      <StudentStatementModal
        isOpen={isStatementOpen && !trialLimits?.isTrial}
        onClose={() => setIsStatementOpen(false)}
        classroom={currentClass}
        initialStudentId={statementStudentId}
        uiStyle={uiStyle}
        lang={lang}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 start-5 z-[65] pointer-events-none max-w-[calc(100vw-2.5rem)] px-5 py-2.5 rounded-xl font-bold text-sm shadow-xl ${
            toast.tone === 'danger'
              ? 'bg-[var(--epl-crimson)] text-white'
              : toast.tone === 'info'
              ? 'bg-[var(--epl-plum)] text-white'
              : 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
