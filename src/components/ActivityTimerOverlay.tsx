import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import { Language } from '../types/league';
import { APP_LOGO_URL, getStrings } from '../utils/i18n';

export type TimerViewMode = 'closed' | 'fullscreen' | 'corner';

interface ActivityTimerOverlayProps {
  viewMode: TimerViewMode;
  onChangeViewMode: (mode: TimerViewMode) => void;
  totalSeconds: number;
  secondsLeft: number;
  isRunning: boolean;
  label: string;
  onChangeLabel: (label: string) => void;
  onSelectPreset: (seconds: number) => void;
  onAdjustDuration: (deltaSeconds: number) => void;
  onToggleRunning: () => void;
  onReset: () => void;
  lang: Language;
  appLogoSrc?: string;
}

const PRESETS_SEC = [30, 60, 120, 180, 300, 600];

export function formatBroadcastClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60)
    .toString()
    .padStart(2, '0');
  const secs = (safe % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export const ActivityTimerOverlay: React.FC<ActivityTimerOverlayProps> = ({
  viewMode,
  onChangeViewMode,
  totalSeconds,
  secondsLeft,
  isRunning,
  label,
  onChangeLabel,
  onSelectPreset,
  onAdjustDuration,
  onToggleRunning,
  onReset,
  lang,
  appLogoSrc,
}) => {
  const s = getStrings(lang);
  const [cornerSide, setCornerSide] = useState<'end' | 'start'>('end');
  const [cornerCompact, setCornerCompact] = useState(false);

  if (viewMode === 'closed') return null;

  const progress = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
  const isFinished = secondsLeft === 0;
  const isWarning = secondsLeft > 0 && secondsLeft <= 10;

  return (
    <AnimatePresence mode="wait">
      {viewMode === 'fullscreen' ? (
        <motion.div
          key="tv-timer-fullscreen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[60] bg-[var(--broadcast-panel)]/96 backdrop-blur-lg text-white flex flex-col justify-between overflow-y-auto"
        >
          <div className="pointer-events-none absolute inset-0 tv-scanlines" />
          <div
            className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
              isFinished
                ? 'bg-[radial-gradient(ellipse_60%_50%_at_50%_45%,rgba(255,40,130,0.34)_0%,transparent_72%)]'
                : 'bg-[radial-gradient(ellipse_60%_50%_at_50%_45%,rgba(56,189,248,0.16)_0%,transparent_72%)]'
            }`}
          />

          {/* Top Broadcast Studio Strip */}
          <div className="relative z-10 bg-[var(--broadcast-header)] border-b border-white/15 flex items-stretch justify-between">
            <div className="flex items-center min-w-0">
              <div className="tv-wing-start bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] ps-5 pe-8 py-3 font-display font-black text-base sm:text-xl flex items-center gap-2.5 whitespace-nowrap">
                <Timer className="w-5 h-5 shrink-0" />
                <span>{s.activityTimer.title}</span>
              </div>
              <span className="hidden sm:inline px-4 text-xs sm:text-sm font-bold text-white/75 truncate">
                {label.trim() || s.activityTimer.defaultLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 px-4 py-2">
              <button
                type="button"
                onClick={() => onChangeViewMode('corner')}
                className="h-9 px-3.5 rounded bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Minimize2 className="w-4 h-4" />
                <span>{s.activityTimer.dockCorner}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('closed')}
                aria-label={s.modals.closeAria}
                className="w-9 h-9 rounded bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Giant Broadcast Pre-Activity Countdown */}
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-8 gap-6 max-w-4xl w-full mx-auto text-center">
            <div className="flex flex-wrap items-center justify-center gap-4">
              <img
                src={appLogoSrc || APP_LOGO_URL}
                alt={s.appTitle}
                referrerPolicy="no-referrer"
                className="h-10 sm:h-11 w-auto max-w-[180px] object-contain logo-on-dark shrink-0"
              />
              <input
                type="text"
                value={label}
                onChange={(e) => onChangeLabel(e.target.value)}
                placeholder={s.activityTimer.labelPlaceholder}
                aria-label={s.activityTimer.labelPlaceholder}
                className="bg-white/10 border border-white/20 focus:border-[var(--broadcast-accent)] outline-none rounded-lg px-4 py-2 text-center font-display font-black text-lg sm:text-2xl text-white placeholder:text-white/45 w-64 sm:w-80"
              />
            </div>

            <div className="text-sm sm:text-base font-extrabold tracking-wide text-white/75">
              {isFinished
                ? s.activityTimer.timesUp
                : isRunning
                ? s.activityTimer.runningSubtitle
                : s.activityTimer.readySubtitle}
            </div>

            {/* Slanted TV Clock Plate */}
            <motion.div
              animate={isFinished ? { scale: [1, 1.03, 1] } : undefined}
              transition={{ duration: 0.7, repeat: isFinished ? Infinity : 0 }}
              className={`relative w-full max-w-2xl rounded-xl border-2 overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,0.8)] ${
                isFinished
                  ? 'bg-[#2c0318] border-[var(--epl-crimson)]'
                  : isWarning
                  ? 'bg-[#27021d] border-[var(--epl-crimson)]'
                  : 'bg-[var(--broadcast-card)] border-[var(--broadcast-accent)]'
              }`}
            >
              <div className="py-8 sm:py-12 px-6">
                <div
                  dir="ltr"
                  className={`font-mono-nums font-black text-7xl sm:text-9xl md:text-[10.5rem] leading-none tracking-tight ${
                    isFinished || isWarning ? 'text-[var(--epl-crimson)]' : 'text-[var(--broadcast-accent)]'
                  }`}
                >
                  {formatBroadcastClock(secondsLeft)}
                </div>
              </div>

              {/* Smooth TV Countdown Progress Bar */}
              <div className="h-2.5 w-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    isFinished || isWarning ? 'bg-[var(--epl-crimson)]' : 'bg-[var(--broadcast-accent)]'
                  }`}
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
            </motion.div>

            {/* Primary Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onToggleRunning}
                className={`h-14 px-8 rounded-lg font-display font-black text-lg inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform ${
                  isRunning
                    ? 'bg-[var(--epl-crimson)] text-white'
                    : 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                }`}
              >
                {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
                <span>{isRunning ? s.activityTimer.pause : s.activityTimer.start}</span>
              </button>

              <button
                type="button"
                onClick={() => onAdjustDuration(60)}
                className="h-14 px-5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-mono-nums font-black text-base inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>1m</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                aria-label={s.activityTimer.reset}
                className="h-14 px-5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{s.activityTimer.reset}</span>
              </button>
            </div>

            {/* Duration Presets */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {PRESETS_SEC.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onSelectPreset(sec)}
                  className={`h-10 px-4 rounded-lg font-mono-nums text-sm font-black cursor-pointer transition-colors ${
                    totalSeconds === sec
                      ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                      : 'bg-white/10 text-white/85 hover:bg-white/20'
                  }`}
                >
                  {sec < 60 ? `${sec}s` : `${sec / 60}m`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onAdjustDuration(-30)}
                className="h-10 px-3 rounded-lg bg-white/10 hover:bg-white/20 font-mono-nums text-xs font-bold text-white/85 cursor-pointer"
              >
                -30s
              </button>
              <button
                type="button"
                onClick={() => onAdjustDuration(30)}
                className="h-10 px-3 rounded-lg bg-white/10 hover:bg-white/20 font-mono-nums text-xs font-bold text-white/85 cursor-pointer"
              >
                +30s
              </button>
            </div>
          </div>
        </motion.div>
      ) : (
        /* Floating TV Corner Countdown Bug */
        <motion.aside
          key="tv-timer-corner"
          initial={{ opacity: 0, y: 20, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.94 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className={`fixed bottom-4 ${
            cornerSide === 'end' ? 'end-4' : 'start-4'
          } z-40 max-w-[calc(100vw-2rem)] ${
            cornerCompact ? 'w-auto' : 'w-72'
          } rounded-lg overflow-hidden bg-[var(--broadcast-panel)]/95 backdrop-blur-md text-white border-2 shadow-[0_20px_50px_rgba(0,0,0,0.65)] ${
            isFinished || isWarning ? 'border-[var(--epl-crimson)]' : 'border-[var(--broadcast-accent)]'
          }`}
        >
          {cornerCompact ? (
            <div className="px-2.5 py-1.5 flex items-center gap-2">
              <Timer className="w-4 h-4 text-[var(--broadcast-accent)] shrink-0" />
              <span
                dir="ltr"
                className={`font-mono-nums font-black text-lg leading-none ${
                  isFinished || isWarning ? 'text-[var(--epl-crimson)]' : 'text-[var(--broadcast-accent)]'
                }`}
              >
                {formatBroadcastClock(secondsLeft)}
              </span>
              <button
                type="button"
                onClick={onToggleRunning}
                aria-label={isRunning ? s.activityTimer.pause : s.activityTimer.start}
                className={`w-7 h-7 rounded inline-flex items-center justify-center cursor-pointer ${
                  isRunning
                    ? 'bg-[var(--epl-crimson)] text-white'
                    : 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                }`}
              >
                {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() => setCornerCompact(false)}
                aria-label={s.activityTimer.expandPanel}
                title={s.activityTimer.expandPanel}
                className="w-7 h-7 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/85 cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCornerSide((prev) => (prev === 'end' ? 'start' : 'end'))}
                aria-label={s.activityTimer.switchCorner}
                title={s.activityTimer.switchCorner}
                className="w-7 h-7 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/85 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('closed')}
                aria-label={s.modals.closeAria}
                title={s.modals.closeAria}
                className="w-7 h-7 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/85 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              <div className="bg-[var(--broadcast-header)] px-3 py-2 flex items-center justify-between gap-2 border-b border-white/15">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Timer className="w-4 h-4 text-[var(--broadcast-accent)] shrink-0" />
                  <span className="font-display text-xs font-black truncate">
                    {label.trim() || s.activityTimer.defaultLabel}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setCornerSide((prev) => (prev === 'end' ? 'start' : 'end'))}
                    title={s.activityTimer.switchCorner}
                    aria-label={s.activityTimer.switchCorner}
                    className="w-7 h-7 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/85 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCornerCompact(true)}
                    title={s.activityTimer.compactPanel}
                    aria-label={s.activityTimer.compactPanel}
                    className="w-7 h-7 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/85 cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeViewMode('fullscreen')}
                    title={s.activityTimer.expandFullscreen}
                    aria-label={s.activityTimer.expandFullscreen}
                    className="w-7 h-7 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/85 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeViewMode('closed')}
                    title={s.modals.closeAria}
                    aria-label={s.modals.closeAria}
                    className="w-7 h-7 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/85 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div
                    dir="ltr"
                    className={`font-mono-nums font-black text-4xl leading-none ${
                      isFinished || isWarning ? 'text-[var(--epl-crimson)]' : 'text-[var(--broadcast-accent)]'
                    }`}
                  >
                    {formatBroadcastClock(secondsLeft)}
                  </div>
                  {isFinished && (
                    <div className="text-[11px] font-black text-[var(--epl-crimson)] mt-1">
                      {s.activityTimer.timesUp}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleRunning}
                    aria-label={isRunning ? s.activityTimer.pause : s.activityTimer.start}
                    className={`w-10 h-10 rounded-lg inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${
                      isRunning
                        ? 'bg-[var(--epl-crimson)] text-white'
                        : 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                    }`}
                  >
                    {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustDuration(60)}
                    className="h-10 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 font-mono-nums text-xs font-black text-white cursor-pointer"
                  >
                    +1m
                  </button>
                  <button
                    type="button"
                    onClick={onReset}
                    aria-label={s.activityTimer.reset}
                    className="w-9 h-10 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="h-1 w-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                isFinished || isWarning ? 'bg-[var(--epl-crimson)]' : 'bg-[var(--broadcast-accent)]'
              }`}
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
