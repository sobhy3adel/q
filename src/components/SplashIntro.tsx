import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Language } from '../types/league';
import { APP_LOGO_URL, PPT_LOGO_URL, getStrings } from '../utils/i18n';

interface SplashIntroProps {
  isVisible: boolean;
  onFinish: () => void;
  lang: Language;
  appLogoSrc?: string;
  pptLogoSrc?: string;
}

const INTRO_DURATION_MS = 2700;

export const SplashIntro: React.FC<SplashIntroProps> = ({
  isVisible,
  onFinish,
  lang,
  appLogoSrc,
  pptLogoSrc,
}) => {
  const s = getStrings(lang);

  useEffect(() => {
    if (!isVisible) return;
    const timer = window.setTimeout(() => {
      onFinish();
    }, INTRO_DURATION_MS);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        onFinish();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [isVisible, onFinish]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="app-tv-splash-intro"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          onClick={onFinish}
          className="fixed inset-0 z-[80] bg-[var(--broadcast-panel)] text-white flex flex-col items-center justify-center overflow-hidden cursor-pointer select-none px-5"
        >
          {/* Stadium Floodlight Cones & Atmospheric Radial Glow */}
          <div className="pointer-events-none absolute inset-0 tv-scanlines" />
          <motion.div
            initial={{ opacity: 0.2, scale: 0.9 }}
            animate={{ opacity: [0.35, 0.75, 0.5], scale: [0.95, 1.08, 1] }}
            transition={{ duration: 2.4, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_68%_52%_at_50%_46%,rgba(0,255,135,0.28)_0%,rgba(55,0,60,0.65)_44%,transparent_80%)]"
          />
          <motion.div
            initial={{ rotate: -14, opacity: 0 }}
            animate={{ rotate: -6, opacity: 0.4 }}
            transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute -top-40 -left-24 w-[55vw] h-[140vh] origin-top-left bg-gradient-to-b from-[#00ff87]/25 via-[#00ff87]/5 to-transparent blur-2xl"
          />
          <motion.div
            initial={{ rotate: 14, opacity: 0 }}
            animate={{ rotate: 6, opacity: 0.35 }}
            transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute -top-40 -right-24 w-[55vw] h-[140vh] origin-top-right bg-gradient-to-b from-[#ff2882]/25 via-[#ff2882]/5 to-transparent blur-2xl"
          />

          {/* Broadcast HUD Orbital Rings */}
          <svg
            aria-hidden="true"
            viewBox="0 0 800 800"
            className="pointer-events-none absolute w-[680px] sm:w-[860px] h-[680px] sm:h-[860px] opacity-25"
          >
            <motion.circle
              cx="400"
              cy="400"
              r="240"
              fill="none"
              stroke="var(--broadcast-accent)"
              strokeWidth="1.5"
              strokeDasharray="12 10"
              initial={{ rotate: 0, scale: 0.8, opacity: 0 }}
              animate={{ rotate: 45, scale: 1, opacity: 1 }}
              transition={{ duration: 2.4, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: '400px 400px' }}
            />
            <motion.circle
              cx="400"
              cy="400"
              r="330"
              fill="none"
              stroke="var(--epl-crimson)"
              strokeWidth="1"
              strokeDasharray="24 14"
              initial={{ rotate: 0, scale: 1.15, opacity: 0 }}
              animate={{ rotate: -35, scale: 1, opacity: 0.85 }}
              transition={{ duration: 2.5, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: '400px 400px' }}
            />
          </svg>

          {/* Sweeping Diagonal TV Broadcast Kinetic Blades */}
          <motion.div
            initial={{ x: lang === 'ar' ? '130vw' : '-130vw' }}
            animate={{ x: lang === 'ar' ? '-130vw' : '130vw' }}
            transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-y-0 w-48 -skew-x-12 bg-[var(--broadcast-accent)]/80"
          />
          <motion.div
            initial={{ x: lang === 'ar' ? '130vw' : '-130vw' }}
            animate={{ x: lang === 'ar' ? '-130vw' : '130vw' }}
            transition={{ duration: 1.05, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-y-0 w-20 -skew-x-12 bg-[var(--epl-crimson)]/90"
          />
          <motion.div
            initial={{ x: lang === 'ar' ? '130vw' : '-130vw' }}
            animate={{ x: lang === 'ar' ? '-130vw' : '130vw' }}
            transition={{ duration: 1.05, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-y-0 w-8 -skew-x-12 bg-white/75"
          />

          {/* Center Wide Broadcast Studio Showcase */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-3xl w-full">
            {/* Broadcast Kicker Strip */}
            <motion.div
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="mb-5 flex items-stretch overflow-hidden rounded bg-[var(--broadcast-header)] border border-white/20 shadow-lg"
            >
              <span className="tv-wing-start bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] ps-4 pe-6 py-1 font-mono-nums text-[11px] sm:text-xs font-black tracking-widest uppercase">
                LIVE STUDIO
              </span>
              <span className="px-4 py-1 text-[11px] sm:text-xs font-extrabold text-white/85">
                {s.splash.subtitle}
              </span>
            </motion.div>

            {/* Wide Horizontal Transparent Logo Showcase on Dark Studio Canvas */}
            <motion.div
              initial={{ scale: 0.72, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 220, damping: 20, delay: 0.18 }}
              className="tv-sheen-once px-4 py-2 flex items-center justify-center mb-5"
            >
              <img
                src={appLogoSrc || APP_LOGO_URL}
                alt={s.appTitle}
                referrerPolicy="no-referrer"
                className="h-20 sm:h-28 md:h-32 w-auto max-w-[82vw] sm:max-w-[440px] object-contain logo-on-dark"
              />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.44, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-white leading-tight drop-shadow-[0_10px_30px_rgba(0,0,0,0.8)]"
            >
              {s.appTitle}
            </motion.h1>

            {/* Dual-Tone Laser Accent Bar */}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, delay: 0.48, ease: [0.16, 1, 0.3, 1] }}
              className="w-60 sm:w-80 h-1.5 mt-5 rounded-full bg-gradient-to-r from-[#00ff87] via-white to-[#ff2882] shadow-[0_0_24px_rgba(0,255,135,0.65)]"
            />

            {/* PPT Brand Producer Crest */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.68, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 flex items-center gap-3 px-4 py-2 rounded-xl bg-white/8 border border-white/15 backdrop-blur-md shadow-xl"
            >
              <img
                src={pptLogoSrc || PPT_LOGO_URL}
                alt={s.footer.producedBy}
                referrerPolicy="no-referrer"
                className="h-7 w-auto max-w-[82px] object-contain logo-on-dark shrink-0"
              />
              <span className="font-display text-sm sm:text-base font-black tracking-wider text-white">
                {s.footer.producedBy}
              </span>
            </motion.div>
          </div>

          {/* Skip Hint */}
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.78 }}
            transition={{ delay: 0.55 }}
            onClick={(e) => {
              e.stopPropagation();
              onFinish();
            }}
            className="absolute bottom-6 px-4 py-2 rounded-lg text-xs font-bold text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            {s.splash.skip}
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
