import React from 'react';
import {
  Award,
  Check,
  FileSpreadsheet,
  Globe,
  HardDrive,
  HelpCircle,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Timer,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ClassRoom, ColorMode, Language, UiStyleId, UndoAction } from '../types/league';
import { getStrings } from '../utils/i18n';
import { formatBroadcastClock, TimerViewMode } from './ActivityTimerOverlay';
import { ThemePicker } from './ThemePicker';

export interface ToolbarTeacherBadge {
  fullName: string;
  expiresAt: number;
  isOffline: boolean;
  onLogout?: () => void;
}

interface WorkspaceToolbarProps {
  uiStyle: UiStyleId;
  onChangeUiStyle: (uiStyle: UiStyleId) => void;
  colorMode: ColorMode;
  onChangeColorMode: (mode: ColorMode) => void;
  classes: ClassRoom[];
  currentClass: ClassRoom | null;
  onSelectClass: (classId: string) => void;
  onCreateClassClick: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  undoAction: UndoAction | null;
  onUndo: () => void;
  onOpenHelp: () => void;
  lang: Language;
  onToggleLang: () => void;
  autoSpotlight: boolean;
  onToggleAutoSpotlight: () => void;
  onTriggerSpotlight: () => void;
  timerViewMode: TimerViewMode;
  timerRunning: boolean;
  timerSecondsLeft: number;
  onOpenTimer: () => void;
  teacherBadge?: ToolbarTeacherBadge | null;
  offlineBackup?: {
    linked: boolean;
    mode?: 'same-folder' | 'handle' | 'needs-permission' | 'browser-only';
    onLinkOrExport: () => void;
  } | null;
  onSaveWorkspace?: () => void;
  justSaved?: boolean;
  onOpenStatement?: () => void;
  trialLocks?: {
    timer?: boolean;
    statement?: boolean;
    spotlight?: boolean;
    themes?: boolean;
    backup?: boolean;
  };
  onLockedThemes?: () => void;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  uiStyle,
  onChangeUiStyle,
  colorMode,
  onChangeColorMode,
  classes,
  currentClass,
  onSelectClass,
  onCreateClassClick,
  isMuted,
  onToggleMute,
  undoAction,
  onUndo,
  onOpenHelp,
  lang,
  onToggleLang,
  autoSpotlight,
  onToggleAutoSpotlight,
  onTriggerSpotlight,
  timerViewMode,
  timerRunning,
  timerSecondsLeft,
  onOpenTimer,
  teacherBadge,
  offlineBackup,
  onSaveWorkspace,
  justSaved = false,
  onOpenStatement,
  trialLocks,
  onLockedThemes,
}) => {
  const s = getStrings(lang);
  const timerActive = timerRunning || timerViewMode !== 'closed';
  const daysLeft = teacherBadge
    ? Math.max(0, Math.ceil((teacherBadge.expiresAt - Date.now()) / 86400000))
    : 0;

  const isPs5 = uiStyle === 'ps5';
  const isClassic = uiStyle === 'classic';
  const isCommand = uiStyle === 'command';

  const outerClass = isPs5
    ? 'relative z-30 px-4 sm:px-8 pt-2 pb-1'
    : 'relative z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]';

  const innerClass = isPs5
    ? 'max-w-7xl mx-auto px-4 sm:px-5 min-h-13 py-1.5 rounded-2xl lg:rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 backdrop-blur-lg flex flex-wrap items-center justify-between gap-2'
    : isClassic
    ? 'w-full px-4 sm:px-6 min-h-12 py-1.5 flex flex-wrap items-center justify-between gap-2'
    : isCommand
    ? 'w-full px-4 sm:px-6 min-h-11 py-1.5 flex flex-wrap items-center justify-between gap-2'
    : 'w-full px-4 sm:px-8 min-h-14 py-1.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3';

  const btnShape = isPs5 ? 'rounded-full' : isClassic ? 'rounded-sm' : 'rounded-lg';

  return (
    <section aria-label={s.toolbar.ariaLabel} className={outerClass}>
      <div className={innerClass}>
        <div className="flex items-center gap-2 min-w-0">
          <select
            aria-label={s.toolbar.currentClassLabel}
            value={currentClass?.id || ''}
            onChange={(e) => onSelectClass(e.target.value)}
            className={`h-9 px-2.5 sm:px-3 ${btnShape} bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs sm:text-sm font-bold text-[var(--text-primary)] cursor-pointer max-w-[130px] sm:max-w-[220px] truncate`}
          >
            {classes.length === 0 ? (
              <option value="">{s.toolbar.noClasses}</option>
            ) : (
              classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            onClick={onCreateClassClick}
            className={`h-9 px-2.5 sm:px-3 inline-flex items-center gap-1 ${btnShape} border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{s.toolbar.newClass}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 min-w-0">
          {undoAction && (
            <button
              type="button"
              onClick={onUndo}
              className={`h-9 px-2.5 sm:px-3 inline-flex items-center gap-1 ${btnShape} bg-[var(--epl-crimson)] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{s.toolbar.undo}</span>
            </button>
          )}

          {/* Classroom Activity Timer */}
          <button
            type="button"
            onClick={onOpenTimer}
            title={s.activityTimer.title}
            className={`h-9 px-2.5 inline-flex items-center gap-1.5 ${btnShape} border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              timerActive
                ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)] border-[var(--accent-solid)] font-black'
                : trialLocks?.timer
                ? 'bg-[var(--bg-surface)] border-amber-400/35 text-amber-300 hover:bg-amber-500/10'
                : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <Timer
              className={`w-3.5 h-3.5 shrink-0 ${
                timerActive
                  ? 'text-[var(--accent-ink)]'
                  : trialLocks?.timer
                  ? 'text-amber-400'
                  : 'text-[var(--epl-emerald)]'
              }`}
            />
            {timerActive ? (
              <span dir="ltr" className="font-mono-nums font-black">
                {formatBroadcastClock(timerSecondsLeft)}
              </span>
            ) : (
              <span className="hidden md:inline">{s.toolbar.timerButton}</span>
            )}
            {trialLocks?.timer && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
          </button>

          {/* Student Points Account Statement ("كشف حساب") */}
          {onOpenStatement && (
            <button
              type="button"
              onClick={onOpenStatement}
              title={s.toolbar.statementButtonTitle}
              className={`h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 ${btnShape} border text-xs font-black whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                trialLocks?.statement
                  ? 'border-amber-400/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  : 'border-[var(--epl-emerald)]/45 bg-[var(--epl-emerald)]/10 hover:bg-[var(--accent-solid)] hover:text-[var(--accent-ink)] hover:border-[var(--accent-solid)] text-[var(--text-primary)]'
              }`}
            >
              <FileSpreadsheet
                className={`w-3.5 h-3.5 shrink-0 ${
                  trialLocks?.statement ? 'text-amber-400' : 'text-[var(--epl-emerald)]'
                }`}
              />
              <span>{s.toolbar.statementButton}</span>
              {trialLocks?.statement && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
            </button>
          )}

          {/* Spotlight Trigger + Auto Toggle */}
          <div
            className={`inline-flex items-center ${btnShape} border ${
              trialLocks?.spotlight
                ? 'border-amber-400/35 bg-amber-500/5'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
            } overflow-hidden shrink-0`}
          >
            <button
              type="button"
              onClick={onTriggerSpotlight}
              title={s.toolbar.spotlight}
              className={`h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                trialLocks?.spotlight
                  ? 'text-amber-300 hover:bg-amber-500/10'
                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Award
                className={`w-3.5 h-3.5 shrink-0 ${
                  trialLocks?.spotlight ? 'text-amber-400' : 'text-[var(--epl-emerald)]'
                }`}
              />
              <span className="hidden md:inline">{s.toolbar.spotlight}</span>
              {trialLocks?.spotlight && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
            </button>
            <button
              type="button"
              onClick={onToggleAutoSpotlight}
              title={autoSpotlight ? s.toolbar.autoSpotlightOn : s.toolbar.autoSpotlightOff}
              aria-label={autoSpotlight ? s.toolbar.autoSpotlightOn : s.toolbar.autoSpotlightOff}
              className={`h-9 px-2 inline-flex items-center gap-1 border-s border-[var(--border-hairline)] text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                autoSpotlight && !trialLocks?.spotlight
                  ? 'bg-[var(--epl-emerald)]/15 text-[var(--epl-emerald)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Tv className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">
                {autoSpotlight && !trialLocks?.spotlight ? s.toolbar.autoLabelOn : s.toolbar.autoLabelOff}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            title={s.toolbar.switchLangLabel}
            aria-label={s.toolbar.switchLangLabel}
            className={`h-9 px-2.5 inline-flex items-center gap-1 ${btnShape} border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-black text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer`}
          >
            <Globe className="w-3.5 h-3.5 text-[var(--epl-emerald)] shrink-0" />
            <span>{s.toolbar.switchLangButton}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? s.toolbar.unmute : s.toolbar.mute}
            aria-label={isMuted ? s.toolbar.unmute : s.toolbar.mute}
            className={`h-9 w-9 inline-flex items-center justify-center ${btnShape} border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0`}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-[var(--epl-crimson)]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[var(--epl-emerald)]" />
            )}
          </button>

          <ThemePicker
            uiStyle={uiStyle}
            onChangeUiStyle={onChangeUiStyle}
            colorMode={colorMode}
            onChangeColorMode={onChangeColorMode}
            lang={lang}
            lockedStyles={trialLocks?.themes}
            onLockedStyleClick={onLockedThemes}
          />

          <button
            type="button"
            onClick={onOpenHelp}
            title={s.toolbar.help}
            aria-label={s.toolbar.help}
            className={`h-9 w-9 inline-flex items-center justify-center ${btnShape} border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0`}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {onSaveWorkspace && (
            <button
              type="button"
              onClick={onSaveWorkspace}
              title={s.toolbar.saveButtonTitle}
              className={`h-9 px-3 inline-flex items-center gap-1.5 ${btnShape} border text-xs font-black whitespace-nowrap shrink-0 cursor-pointer transition-all active:scale-95 ${
                justSaved
                  ? 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                  : 'border-[var(--epl-emerald)]/45 bg-[var(--epl-emerald)]/12 text-[var(--epl-emerald)] hover:bg-[var(--accent-solid)] hover:text-[var(--accent-ink)] hover:border-[var(--accent-solid)]'
              }`}
            >
              {justSaved ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Save className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{justSaved ? s.toolbar.savedButton : s.toolbar.saveButton}</span>
            </button>
          )}

          {offlineBackup && (
            <button
              type="button"
              onClick={offlineBackup.onLinkOrExport}
              title={
                offlineBackup.mode === 'same-folder'
                  ? s.toolbar.backupSameFolderLinked
                  : offlineBackup.linked
                  ? s.toolbar.backupFileLinked
                  : offlineBackup.mode === 'needs-permission'
                  ? s.toolbar.backupNeedsPermission
                  : s.toolbar.backupFileButton
              }
              className={`h-9 px-2.5 inline-flex items-center gap-1.5 ${btnShape} border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                trialLocks?.backup
                  ? 'border-amber-400/35 bg-amber-500/10 text-amber-300'
                  : offlineBackup.linked
                  ? 'border-[var(--epl-emerald)]/45 bg-[var(--epl-emerald)]/12 text-[var(--epl-emerald)]'
                  : offlineBackup.mode === 'needs-permission'
                  ? 'border-amber-400/55 bg-amber-400/12 text-amber-400'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">
                {offlineBackup.mode === 'same-folder'
                  ? s.toolbar.backupSameFolderLinked
                  : offlineBackup.linked
                  ? s.toolbar.backupFileLinked
                  : offlineBackup.mode === 'needs-permission'
                  ? s.toolbar.backupNeedsPermission
                  : s.toolbar.backupFileButton}
              </span>
              {trialLocks?.backup && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
            </button>
          )}

          {teacherBadge && (
            <div
              className={`hidden xl:flex items-center gap-2 ps-2.5 pe-2 h-9 ${btnShape} border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs shrink-0`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--epl-emerald)] shrink-0" />
              <span className="font-bold text-[var(--text-primary)] max-w-[110px] truncate">
                {teacherBadge.fullName}
              </span>
              <span className="text-[11px] font-bold text-[var(--text-muted)] border-s border-[var(--border-hairline)] ps-2">
                {teacherBadge.isOffline
                  ? `${s.auth.offlineBadge} · ${
                      daysLeft === 0 ? s.auth.expiresToday : s.auth.daysLeft(daysLeft)
                    }`
                  : daysLeft === 0
                  ? s.auth.expiresToday
                  : s.auth.daysLeft(daysLeft)}
              </span>
              {teacherBadge.onLogout && (
                <button
                  type="button"
                  onClick={teacherBadge.onLogout}
                  title={s.auth.logoutButton}
                  aria-label={s.auth.logoutButton}
                  className="h-7 px-2 rounded bg-[var(--bg-elevated)] hover:bg-[var(--epl-crimson)] hover:text-white text-[11px] font-bold text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <LogOut className="w-3 h-3" />
                  <span>{s.auth.logoutButton}</span>
                </button>
              )}
            </div>
          )}

          {teacherBadge?.onLogout && (
            <button
              type="button"
              onClick={teacherBadge.onLogout}
              title={s.auth.logoutButton}
              aria-label={s.auth.logoutButton}
              className={`xl:hidden h-9 w-9 inline-flex items-center justify-center ${btnShape} border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--epl-crimson)] hover:bg-[var(--epl-crimson)]/10 cursor-pointer shrink-0`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
