import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Brain,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  Mic,
  ShieldCheck,
  Trophy,
  Tv,
  X,
} from 'lucide-react';
import { Language } from '../types/league';
import { SpotlightData, SpotlightKind } from '../utils/leagueHelpers';
import { getCategoryLabel, getStrings } from '../utils/i18n';
import { ClubCrest } from './ClubCrest';

interface BroadcastSpotlightProps {
  spotlight: SpotlightData | null;
  lang: Language;
  durationMs?: number;
  autoSpotlight: boolean;
  onToggleAutoSpotlight: () => void;
  onDismiss: () => void;
  onNextSpotlight: () => void;
}

const KIND_STYLE: Record<
  SpotlightKind,
  { wingBg: string; wingText: string; accentHex: string; statBg: string }
> = {
  mvp: {
    wingBg: 'bg-[#00ff87]',
    wingText: 'text-[#14061f]',
    accentHex: '#00ff87',
    statBg: 'bg-[#00ff87] text-[#14061f]',
  },
  concentration: {
    wingBg: 'bg-[#05f0ff]',
    wingText: 'text-[#14061f]',
    accentHex: '#05f0ff',
    statBg: 'bg-[#05f0ff] text-[#14061f]',
  },
  oralExam: {
    wingBg: 'bg-[#ff2882]',
    wingText: 'text-white',
    accentHex: '#ff2882',
    statBg: 'bg-[#ff2882] text-white',
  },
  commitment: {
    wingBg: 'bg-[#f6eb61]',
    wingText: 'text-[#14061f]',
    accentHex: '#f6eb61',
    statBg: 'bg-[#f6eb61] text-[#14061f]',
  },
  behavior: {
    wingBg: 'bg-[#00ff87]',
    wingText: 'text-[#14061f]',
    accentHex: '#00ff87',
    statBg: 'bg-[#00ff87] text-[#14061f]',
  },
};

function renderKindIcon(kind: SpotlightKind, className = 'w-6 h-6 shrink-0') {
  switch (kind) {
    case 'mvp':
      return <Trophy className={className} />;
    case 'concentration':
      return <Brain className={className} />;
    case 'oralExam':
      return <Mic className={className} />;
    case 'commitment':
      return <ShieldCheck className={className} />;
    case 'behavior':
      return <HeartHandshake className={className} />;
  }
}

export const BroadcastSpotlight: React.FC<BroadcastSpotlightProps> = ({
  spotlight,
  lang,
  durationMs = 7000,
  autoSpotlight,
  onToggleAutoSpotlight,
  onDismiss,
  onNextSpotlight,
}) => {
  const s = getStrings(lang);

  useEffect(() => {
    if (!spotlight) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [spotlight, onDismiss]);

  return (
    <AnimatePresence>
      {spotlight && (
        <motion.div
          key={`spotlight-overlay-${spotlight.timestamp}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onDismiss}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 overflow-y-auto"
        >
          {/* Single continuous mounted Broadcast Stage (ZERO cut between intro curtain and hero card!) */}
          <motion.aside
            onClick={(e) => e.stopPropagation()}
            aria-live="polite"
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="relative my-auto w-full max-w-5xl overflow-hidden rounded-lg bg-[var(--broadcast-panel)] text-white border-2 border-white/25 shadow-[0_32px_100px_rgba(0,0,0,0.9)]"
          >
            {/* === UNDERNEATH: Full Hero Reveal Card (Always Mounted, Revealed Seamlessly) === */}
            <div>
              {/* Top Broadcast Header Ribbon */}
              <div className="flex items-stretch justify-between bg-[var(--broadcast-header)] border-b border-white/15">
                <div className="flex items-center min-w-0">
                  <div
                    className={`tv-wing-start px-5 sm:px-9 py-3 flex items-center gap-2.5 font-display font-black text-base sm:text-xl whitespace-nowrap ${
                      KIND_STYLE[spotlight.kind].wingBg
                    } ${KIND_STYLE[spotlight.kind].wingText}`}
                  >
                    {renderKindIcon(spotlight.kind, 'w-5 h-5 sm:w-6 sm:h-6 shrink-0')}
                    <span>{s.spotlight.categories[spotlight.kind].kicker}</span>
                  </div>
                  <span className="hidden sm:inline px-4 text-xs sm:text-base font-extrabold text-white/80 truncate">
                    {s.spotlight.liveBadge}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 px-3 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleAutoSpotlight}
                    className={`h-8 px-2.5 rounded text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      autoSpotlight
                        ? 'bg-[var(--broadcast-accent)]/20 text-[var(--broadcast-accent)]'
                        : 'bg-white/10 text-white/75 hover:bg-white/20'
                    }`}
                  >
                    <Tv className="w-3.5 h-3.5" />
                    <span>{autoSpotlight ? s.toolbar.autoLabelOn : s.toolbar.autoLabelOff}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onNextSpotlight}
                    title={s.spotlight.nextAria}
                    aria-label={s.spotlight.nextAria}
                    className="w-9 h-9 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/85 hover:text-white cursor-pointer"
                  >
                    {lang === 'ar' ? (
                      <ChevronLeft className="w-5 h-5" />
                    ) : (
                      <ChevronRight className="w-5 h-5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onDismiss}
                    title={s.spotlight.dismissAria}
                    aria-label={s.spotlight.dismissAria}
                    className="w-9 h-9 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/85 hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Giant Center Hero Body */}
              <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
                <div className="md:col-span-8 flex flex-col sm:flex-row items-center gap-6 px-6 sm:px-10 py-8 sm:py-12 min-w-0">
                  <motion.div
                    initial={{ scale: 0.72, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.72, type: 'spring', stiffness: 280, damping: 20 }}
                    className="shrink-0 scale-110 sm:scale-125"
                  >
                    <ClubCrest student={spotlight.student} size="xl" />
                  </motion.div>

                  <div className="min-w-0 flex-1 text-center sm:text-start space-y-2.5">
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.76, duration: 0.3 }}
                      className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-base sm:text-xl font-black"
                    >
                      <span
                        className="font-mono-nums"
                        style={{ color: KIND_STYLE[spotlight.kind].accentHex }}
                      >
                        #{spotlight.overallRank}
                      </span>
                      <span className="text-white/35" aria-hidden="true">
                        /
                      </span>
                      <span className="text-white/85">
                        {s.spotlight.categories[spotlight.kind].subtitle}
                      </span>
                    </motion.div>

                    <motion.h3
                      initial={{ y: 16, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.8, duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                      className="font-display text-5xl sm:text-7xl lg:text-8xl font-black text-white leading-[1.08] tracking-tight break-words"
                    >
                      {spotlight.student.name}
                    </motion.h3>
                  </div>
                </div>

                {/* Massive Slanted Hero Stat Block */}
                <div
                  className={`md:col-span-4 tv-wing-end-md px-8 py-8 flex flex-col items-center justify-center text-center ${
                    KIND_STYLE[spotlight.kind].statBg
                  }`}
                >
                  <motion.div
                    initial={{ scale: 0.65, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.84, type: 'spring', stiffness: 300, damping: 20 }}
                    className="font-mono-nums text-7xl sm:text-8xl lg:text-9xl font-black leading-none"
                  >
                    {spotlight.statValue}
                  </motion.div>
                  <div className="text-lg sm:text-2xl font-black mt-2 whitespace-nowrap">
                    {s.spotlight.categories[spotlight.kind].statLabel}
                  </div>
                </div>
              </div>

              {/* Full-Width 4-Category Stats Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-white/15 bg-black/45 divide-x divide-white/10 rtl:divide-x-reverse">
                {(['concentration', 'commitment', 'oralExam', 'behavior'] as const).map((cat) => (
                  <div key={cat} className="px-4 py-3.5 text-center">
                    <div className="text-xs sm:text-sm font-bold text-white/70">
                      {getCategoryLabel(cat, lang)}
                    </div>
                    <div className="font-mono-nums text-2xl sm:text-3xl font-black text-white mt-0.5">
                      {spotlight.student[cat]}
                    </div>
                  </div>
                ))}
              </div>

              {/* Broadcast Countdown Sweep Bar */}
              <div className="h-1.5 w-full bg-white/10 overflow-hidden">
                <motion.div
                  key={`bar-${spotlight.timestamp}`}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: durationMs / 1000, ease: 'linear' }}
                  style={{
                    backgroundColor: KIND_STYLE[spotlight.kind].accentHex,
                    transformOrigin: lang === 'ar' ? 'right' : 'left',
                  }}
                  className="h-full w-full"
                />
              </div>
            </div>

            {/* === OVERLAY CURTAIN: Seamless TV Broadcast Intro Wipe (Slides smoothly aside at 0.72s!) === */}
            <motion.div
              key={`curtain-${spotlight.timestamp}`}
              initial={{ x: '0%' }}
              animate={{ x: lang === 'ar' ? '-105%' : '105%' }}
              transition={{
                delay: 0.72,
                duration: 0.48,
                ease: [0.77, 0, 0.175, 1],
              }}
              className="pointer-events-none absolute inset-0 z-30 bg-gradient-to-r from-[var(--broadcast-header)] via-[var(--broadcast-wing)] to-[var(--broadcast-panel)] flex flex-col items-center justify-center px-6 text-center overflow-hidden"
            >
              {/* Diagonal Accent Wipe Stripe */}
              <motion.div
                initial={{ x: lang === 'ar' ? '120%' : '-120%' }}
                animate={{ x: lang === 'ar' ? '-120%' : '120%' }}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                style={{ backgroundColor: KIND_STYLE[spotlight.kind].accentHex }}
                className="absolute inset-y-0 w-40 opacity-25 -skew-x-12"
              />

              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 flex flex-col items-center gap-4"
              >
                <div
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-lg flex items-center justify-center shadow-2xl ${
                    KIND_STYLE[spotlight.kind].wingBg
                  } ${KIND_STYLE[spotlight.kind].wingText}`}
                >
                  {renderKindIcon(spotlight.kind, 'w-11 h-11 sm:w-14 sm:h-14')}
                </div>
                <div className="text-sm sm:text-lg font-black tracking-widest text-white/80">
                  {s.spotlight.liveBadge}
                </div>
                <h2
                  className="font-display text-5xl sm:text-7xl lg:text-8xl font-black leading-none"
                  style={{ color: KIND_STYLE[spotlight.kind].accentHex }}
                >
                  {s.spotlight.categories[spotlight.kind].kicker}
                </h2>
              </motion.div>
            </motion.div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
