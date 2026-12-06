import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  List,
  Pause,
  Play,
  Trash2,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { ClassRoom, Language, UiStyleId } from '../types/league';
import { generateSmartInsights } from '../utils/leagueHelpers';
import { formatRelativeTime, getStrings } from '../utils/i18n';

interface NewsTickerProps {
  uiStyle: UiStyleId;
  currentClass: ClassRoom | null;
  lastUpdateTick: number;
  onClearNews: () => void;
  lang: Language;
}

interface TickerEntry {
  id: string;
  tag: string;
  text: string;
  tone: 'breaking' | 'info' | 'win';
}

export const NewsTicker: React.FC<NewsTickerProps> = ({
  uiStyle,
  currentClass,
  lastUpdateTick,
  onClearNews,
  lang,
}) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showFeed, setShowFeed] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const s = getStrings(lang);

  useEffect(() => {
    if (!showFeed) return;
    const onPointerDown = (ev: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setShowFeed(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setShowFeed(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showFeed]);

  const entries: TickerEntry[] = useMemo(() => {
    if (!currentClass) return [];
    const list: TickerEntry[] = [];

    const latestEvent = currentClass.news?.[0];
    if (latestEvent) {
      list.push({
        id: latestEvent.id,
        tag: lang === 'en' ? latestEvent.enSource || latestEvent.source : latestEvent.source,
        text: lang === 'en' ? latestEvent.enMessage || latestEvent.message : latestEvent.message,
        tone:
          latestEvent.type === 'success' || latestEvent.type === 'warning'
            ? 'breaking'
            : 'info',
      });
    }

    const insights = generateSmartInsights(currentClass, lang);
    insights.forEach((msg, idx) => {
      list.push({
        id: `insight-${idx}-${currentClass.id}-${lang}`,
        tag: idx === 0 ? s.ticker.topRaceTag : s.ticker.statsTag,
        text: msg,
        tone: idx === 0 ? 'win' : 'info',
      });
    });

    return list;
  }, [currentClass, lang, s.ticker.statsTag, s.ticker.topRaceTag]);

  useEffect(() => {
    setIndex(0);
  }, [lastUpdateTick, currentClass?.id]);

  useEffect(() => {
    if (paused || entries.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % entries.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [paused, entries.length]);

  if (!currentClass || entries.length === 0) return null;

  const safeIndex = index % entries.length;
  const active = entries[safeIndex];
  const historyNews = currentClass.news || [];

  const tagBg =
    active.tone === 'breaking'
      ? 'bg-[var(--epl-crimson)] text-white'
      : active.tone === 'win'
      ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
      : 'bg-[var(--broadcast-wing)] text-white';

  const renderDrawer = () =>
    showFeed && (
      <div className="mt-2 rounded-xl bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-2xl">
        <div className="w-full px-4 sm:px-6 py-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-black text-base">{s.ticker.historyTitle}</h3>
            <div className="flex items-center gap-2">
              {historyNews.length > 0 && (
                <button
                  type="button"
                  onClick={onClearNews}
                  className="h-8 px-2.5 rounded border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--epl-crimson)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{s.ticker.clearHistory}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowFeed(false)}
                aria-label={s.ticker.closeAria}
                className="w-8 h-8 rounded hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto">
            {(historyNews.length > 0
              ? historyNews.map((item) => ({
                  id: item.id,
                  source: lang === 'en' ? item.enSource || item.source : item.source,
                  message: lang === 'en' ? item.enMessage || item.message : item.message,
                  timestamp: item.timestamp,
                }))
              : entries.map((e) => ({ id: e.id, source: e.tag, message: e.text, timestamp: '' }))
            ).map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <span className="text-xs font-black text-[var(--epl-emerald)]">
                    {item.source}
                  </span>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{item.message}</p>
                </div>
                {item.timestamp && (
                  <span className="text-[11px] text-[var(--text-muted)] font-mono-nums shrink-0">
                    {formatRelativeTime(item.timestamp, lang)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );

  // PS5 HORIZON: Floating Frosted Capsule Notification Pill
  if (uiStyle === 'ps5') {
    return (
      <div ref={rootRef} className="relative z-20 px-4 sm:px-8 pt-2">
        <div className="max-w-7xl mx-auto">
          <div className="rounded-full bg-[var(--bg-surface)]/80 backdrop-blur-xl border border-[var(--border-hairline)] shadow-[0_8px_28px_rgba(0,0,0,0.16)] px-3 py-1.5 flex items-center justify-between gap-3">
            <div
              className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
              onClick={() => setShowFeed((v) => !v)}
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              <span
                className={`h-8 px-3.5 rounded-full text-xs font-black whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${tagBg}`}
              >
                {active.tone === 'breaking' ? (
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                ) : active.tone === 'win' ? (
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{active.tag}</span>
              </span>

              <div className="flex-1 min-w-0 overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${active.id}-${active.text}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="font-display text-xs sm:text-sm font-extrabold text-[var(--text-primary)] truncate"
                  >
                    {active.text}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev - 1 + entries.length) % entries.length)}
                aria-label={s.ticker.prevAria}
                className="w-7 h-7 rounded-full hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer text-[var(--text-secondary)]"
              >
                {lang === 'ar' ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev + 1) % entries.length)}
                aria-label={s.ticker.nextAria}
                className="w-7 h-7 rounded-full hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer text-[var(--text-secondary)]"
              >
                {lang === 'ar' ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowFeed((v) => !v)}
                aria-label={s.ticker.historyAria}
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer ${
                  showFeed
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                    : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {renderDrawer()}
        </div>
      </div>
    );
  }

  // CLASSIC LEDGER: Formal Rectangular Championship Bulletin Strip
  if (uiStyle === 'classic') {
    return (
      <div ref={rootRef} className="relative z-20 px-4 sm:px-6 pt-3">
        <div className="rounded-sm border-2 border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 flex items-center justify-between gap-3">
          <div
            className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
            onClick={() => setShowFeed((v) => !v)}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <span
              className={`px-2.5 py-1 rounded-sm text-xs font-black whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${tagBg}`}
            >
              {active.tone === 'breaking' ? (
                <Flame className="w-3.5 h-3.5 shrink-0" />
              ) : active.tone === 'win' ? (
                <Trophy className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Zap className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{active.tag}</span>
            </span>

            <span className="font-display text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
              {active.text}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0 text-[var(--text-secondary)]">
            <span className="hidden sm:inline font-mono-nums text-[11px] font-bold text-[var(--text-muted)] me-1">
              {safeIndex + 1}/{entries.length}
            </span>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + entries.length) % entries.length)}
              aria-label={s.ticker.prevAria}
              className="w-7 h-7 rounded-sm hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
            >
              {lang === 'ar' ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % entries.length)}
              aria-label={s.ticker.nextAria}
              className="w-7 h-7 rounded-sm hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
            >
              {lang === 'ar' ? (
                <ChevronLeft className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowFeed((v) => !v)}
              aria-label={s.ticker.historyAria}
              className={`w-7 h-7 rounded-sm inline-flex items-center justify-center cursor-pointer ${
                showFeed ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]' : 'hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {renderDrawer()}
      </div>
    );
  }

  // COMMAND SPLIT: Compact inline status ribbon (Command also has docked event feed on desktop)
  if (uiStyle === 'command') {
    return (
      <div
        ref={rootRef}
        className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 sm:px-6 h-10 flex items-center justify-between gap-3 relative z-20"
      >
        <div
          className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
          onClick={() => setShowFeed((v) => !v)}
        >
          <span className="font-mono-nums text-[11px] font-black text-[var(--epl-emerald)] shrink-0">
            [{active.tag}]
          </span>
          <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
            {active.text}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + entries.length) % entries.length)}
            aria-label={s.ticker.prevAria}
            className="w-7 h-7 rounded hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
          >
            {lang === 'ar' ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % entries.length)}
            aria-label={s.ticker.nextAria}
            className="w-7 h-7 rounded hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center cursor-pointer"
          >
            {lang === 'ar' ? (
              <ChevronLeft className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowFeed((v) => !v)}
            aria-label={s.ticker.historyAria}
            className={`w-7 h-7 rounded inline-flex items-center justify-center cursor-pointer ${
              showFeed ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]' : 'hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>

        {showFeed && (
          <div className="absolute inset-x-0 top-full z-[55] px-4 sm:px-6">{renderDrawer()}</div>
        )}
      </div>
    );
  }

  // BROADCAST STUDIO: Full-Width Slanted TV Broadcast Ticker
  return (
    <div
      ref={rootRef}
      className="relative z-20 bg-[var(--broadcast-bar)] text-white border-b-2 border-[var(--broadcast-accent)]/40"
    >
      <div className="w-full h-14 flex items-stretch justify-between gap-3 pe-4 sm:pe-8">
        <div
          className="flex items-stretch gap-4 min-w-0 flex-1 cursor-pointer"
          onClick={() => setShowFeed((v) => !v)}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div
            className={`tv-wing-start ps-4 sm:ps-8 pe-6 sm:pe-8 text-xs sm:text-sm font-black whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${tagBg}`}
          >
            {active.tone === 'breaking' ? (
              <Flame className="w-4 h-4 shrink-0" />
            ) : active.tone === 'win' ? (
              <Trophy className="w-4 h-4 shrink-0" />
            ) : (
              <Zap className="w-4 h-4 shrink-0" />
            )}
            <span>{active.tag}</span>
          </div>

          <div className="relative flex-1 min-w-0 overflow-hidden flex items-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${active.id}-${active.text}`}
                initial={{
                  opacity: 0,
                  clipPath: lang === 'ar' ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)',
                }}
                animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0%)' }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="font-display text-sm sm:text-base md:text-lg font-extrabold text-white truncate w-full"
              >
                {active.text}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="hidden sm:inline font-mono-nums text-xs font-bold text-white/65 me-2">
            {safeIndex + 1}/{entries.length}
          </span>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + entries.length) % entries.length)}
            aria-label={s.ticker.prevAria}
            className="w-8 h-8 rounded hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
          >
            {lang === 'ar' ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? s.ticker.playAria : s.ticker.pauseAria}
            className="w-8 h-8 rounded hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % entries.length)}
            aria-label={s.ticker.nextAria}
            className="w-8 h-8 rounded hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
          >
            {lang === 'ar' ? (
              <ChevronLeft className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowFeed((v) => !v)}
            aria-label={s.ticker.historyAria}
            className={`w-8 h-8 rounded inline-flex items-center justify-center cursor-pointer ${
              showFeed ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]' : 'hover:bg-white/15'
            }`}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showFeed && (
        <div className="absolute inset-x-0 top-full z-[55] px-4 sm:px-8">{renderDrawer()}</div>
      )}
    </div>
  );
};
