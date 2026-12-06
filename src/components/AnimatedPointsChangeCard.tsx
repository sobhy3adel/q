import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, Sparkles } from 'lucide-react';
import { Language, Student, StudentProgressDelta, UiStyleId } from '../types/league';
import { getStrings } from '../utils/i18n';
import { ClubCrest } from './ClubCrest';

interface AnimatedPointsChangeCardProps {
  entry: StudentProgressDelta;
  student?: Student;
  maxPointsRef: number;
  delayMs?: number;
  uiStyle?: UiStyleId;
  lang: Language;
  darkSurface?: boolean;
}

export const AnimatedPointsChangeCard: React.FC<AnimatedPointsChangeCardProps> = ({
  entry,
  student,
  maxPointsRef,
  delayMs = 180,
  uiStyle = 'broadcast',
  lang,
  darkSurface = true,
}) => {
  const s = getStrings(lang);
  const wonPoints = entry.pointsDelta > 0;
  const rankDiff = entry.oldRank - entry.newRank;

  const [displayPoints, setDisplayPoints] = useState<number>(entry.oldPoints);
  const [phaseActive, setPhaseActive] = useState<boolean>(false);

  useEffect(() => {
    setDisplayPoints(entry.oldPoints);
    setPhaseActive(false);

    let rafId = 0;
    const startTimer = window.setTimeout(() => {
      setPhaseActive(true);
      if (entry.oldPoints === entry.newPoints) {
        setDisplayPoints(entry.newPoints);
        return;
      }
      const duration = 950;
      const t0 = performance.now();
      const step = (now: number) => {
        const elapsed = now - t0;
        const t = Math.min(1, elapsed / duration);
        // Smooth easeOutCubic curve
        const eased = 1 - Math.pow(1 - t, 3);
        const val = Math.round(entry.oldPoints + (entry.newPoints - entry.oldPoints) * eased);
        setDisplayPoints(val);
        if (t < 1) {
          rafId = requestAnimationFrame(step);
        }
      };
      rafId = requestAnimationFrame(step);
    }, delayMs);

    return () => {
      window.clearTimeout(startTimer);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [entry.studentId, entry.oldPoints, entry.newPoints, delayMs]);

  const safeMax = Math.max(maxPointsRef, entry.newPoints, entry.oldPoints, 1);
  const oldPct = Math.min(100, Math.max(0, (entry.oldPoints / safeMax) * 100));
  const newPct = Math.min(100, Math.max(0, (entry.newPoints / safeMax) * 100));
  const gainedPct = Math.max(0, newPct - oldPct);

  const cardShape =
    uiStyle === 'ps5' ? 'rounded-2xl' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-xl';

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.38, delay: delayMs / 1000, ease: [0.16, 1, 0.3, 1] }}
      className={`${cardShape} relative overflow-hidden p-3.5 sm:p-4 border transition-colors ${
        wonPoints
          ? 'bg-[var(--leader-bg)] border-[var(--broadcast-accent)]/80 shadow-[0_12px_30px_rgba(0,255,135,0.14)]'
          : darkSurface
          ? 'bg-white/6 border-white/15'
          : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)]'
      }`}
    >
      {/* Top Row: Student Identity + Rank Transition */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ClubCrest student={student} label={entry.name} size="sm" />
          <div className="min-w-0">
            <div className="font-display font-black text-base sm:text-lg text-white truncate">
              {entry.name}
            </div>
            <div className="flex items-center gap-1.5 font-mono-nums text-[11px] font-bold text-white/70">
              <span>#{entry.oldRank}</span>
              <span aria-hidden="true">→</span>
              <motion.span
                animate={phaseActive && rankDiff > 0 ? { scale: [1, 1.25, 1] } : {}}
                transition={{ duration: 0.45, delay: 0.35 }}
                className={`font-black ${
                  rankDiff > 0
                    ? 'text-[var(--broadcast-accent)]'
                    : rankDiff < 0
                    ? 'text-[var(--epl-crimson)]'
                    : 'text-white'
                }`}
              >
                #{entry.newRank}
              </motion.span>
              {rankDiff !== 0 && (
                <motion.span
                  initial={{ scale: 0, opacity: 0 }}
                  animate={phaseActive ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 18, delay: 0.2 }}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-black ${
                    rankDiff > 0
                      ? 'bg-[var(--broadcast-accent)]/20 text-[var(--broadcast-accent)]'
                      : 'bg-[var(--epl-crimson)]/20 text-[var(--epl-crimson)]'
                  }`}
                >
                  {rankDiff > 0 ? (
                    <ArrowUp className="w-3 h-3 stroke-[3]" />
                  ) : (
                    <ArrowDown className="w-3 h-3 stroke-[3]" />
                  )}
                  {Math.abs(rankDiff)}
                </motion.span>
              )}
            </div>
          </div>
        </div>

        {/* Animated Points Counter + Delta Pill */}
        <div className="flex items-center gap-2 shrink-0">
          {wonPoints && (
            <motion.div
              initial={{ scale: 0.3, y: 12, opacity: 0 }}
              animate={
                phaseActive
                  ? { scale: [0.4, 1.22, 1], y: 0, opacity: 1 }
                  : { scale: 0.3, y: 12, opacity: 0 }
              }
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="px-2.5 py-1 rounded-lg bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] font-mono-nums text-xs sm:text-sm font-black inline-flex items-center gap-1 shadow-lg"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>+{entry.pointsDelta}</span>
            </motion.div>
          )}

          <div className="text-end">
            <div className="flex items-baseline justify-end gap-1.5 font-mono-nums leading-none">
              <span className="text-xs font-bold text-white/50 line-through">
                {entry.oldPoints}
              </span>
              <span aria-hidden="true" className="text-xs text-white/50">
                →
              </span>
              <motion.span
                animate={
                  phaseActive && wonPoints
                    ? { scale: [1, 1.16, 1] }
                    : {}
                }
                transition={{ duration: 0.4, delay: 0.7 }}
                className={`text-2xl sm:text-3xl font-black ${
                  wonPoints ? 'text-[var(--broadcast-accent)]' : 'text-white'
                }`}
              >
                {displayPoints}
              </motion.span>
            </div>
            <div className="text-[10px] font-bold text-white/60 mt-0.5">
              {s.matchArena.wasLabel} {entry.oldPoints} · {s.matchArena.nowLabel} {entry.newPoints}
            </div>
          </div>
        </div>
      </div>

      {/* Animated Before -> After Horizontal Bar */}
      <div className="mt-3 space-y-1">
        <div className="relative h-3 w-full rounded-full bg-black/45 border border-white/10 overflow-hidden flex items-center">
          {/* Existing / Previous Points Base */}
          <div
            className="h-full bg-white/35 transition-all duration-300"
            style={{ width: `${oldPct}%` }}
          />
          {/* Animated Gained Slice */}
          {gainedPct > 0 && (
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: phaseActive ? `${gainedPct}%` : 0 }}
              transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
              className="h-full bg-gradient-to-r from-[var(--broadcast-accent)] to-emerald-300 shadow-[0_0_16px_var(--broadcast-accent)]"
            />
          )}
        </div>
      </div>
    </motion.div>
  );
};
