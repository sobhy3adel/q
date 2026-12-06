import React from 'react';
import {
  Dices,
  FolderKanban,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  Swords,
  Trophy,
} from 'lucide-react';
import { Language, TabId, UiStyleId } from '../types/league';
import { APP_LOGO_URL, getStrings } from '../utils/i18n';

interface TopBarProps {
  uiStyle: UiStyleId;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  lang: Language;
  appLogoSrc?: string;
  lockedTabs?: Partial<Record<TabId, boolean>>;
}

export const TAB_ITEMS: { id: TabId; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'points', Icon: LayoutGrid },
  { id: 'standings', Icon: Trophy },
  { id: 'match', Icon: Swords },
  { id: 'draw', Icon: Dices },
  { id: 'studio', Icon: FolderKanban },
];

export const TopBar: React.FC<TopBarProps> = ({
  uiStyle,
  activeTab,
  onSelectTab,
  isFullscreen,
  onToggleFullscreen,
  lang,
  appLogoSrc,
  lockedTabs,
}) => {
  const s = getStrings(lang);

  // PS5 HORIZON: Floating Console Capsule Header
  if (uiStyle === 'ps5') {
    return (
      <header className="sticky top-0 z-40 px-4 sm:px-8 pt-3 pb-1">
        <div className="max-w-7xl mx-auto rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 backdrop-blur-xl shadow-[0_14px_40px_rgba(0,0,0,0.22)] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onSelectTab('standings')}
            className="inline-flex items-center gap-2.5 font-display text-base sm:text-xl font-black tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={appLogoSrc || APP_LOGO_URL}
              alt={s.appTitle}
              referrerPolicy="no-referrer"
              className="h-8 sm:h-9 w-auto max-w-[140px] object-contain logo-adaptive shrink-0"
            />
            <span className="hidden lg:inline">{s.appTitle}</span>
          </button>

          <nav
            aria-label={s.navAriaLabel}
            className="hidden md:flex items-center gap-1.5 bg-[var(--bg-elevated)]/85 border border-[var(--border-hairline)] rounded-full p-1"
          >
            {TAB_ITEMS.map(({ id: tabId, Icon }) => {
              const isActive = activeTab === tabId;
              const isLocked = Boolean(lockedTabs?.[tabId]);
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => onSelectTab(tabId)}
                  className={`h-10 px-4 rounded-full text-xs sm:text-sm font-black inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    isActive
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)] shadow-lg'
                      : isLocked
                      ? 'text-amber-300/85 hover:text-amber-200 hover:bg-amber-500/10'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{s.tabs[tabId]}</span>
                  {isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="h-10 px-4 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] hover:border-[var(--epl-emerald)] text-xs sm:text-sm font-black text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4 text-[var(--epl-emerald)] shrink-0" />
                <span className="hidden sm:inline">{s.exitFullscreen}</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 text-[var(--epl-emerald)] shrink-0" />
                <span className="hidden sm:inline">{s.fullscreen}</span>
              </>
            )}
          </button>
        </div>

        <nav
          aria-label={s.quickNavAriaLabel}
          className="md:hidden mt-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 backdrop-blur-lg px-2 py-1 overflow-x-auto flex items-center justify-around gap-1"
        >
          {TAB_ITEMS.map(({ id: tabId, Icon }) => {
            const isActive = activeTab === tabId;
            const isLocked = Boolean(lockedTabs?.[tabId]);
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onSelectTab(tabId)}
                className={`h-8 px-3 rounded-full text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                    : isLocked
                    ? 'text-amber-300/85'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{s.tabs[tabId]}</span>
                {isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
              </button>
            );
          })}
        </nav>
      </header>
    );
  }

  // COMMAND SPLIT: Ultra-Compact Architectural Command Header
  if (uiStyle === 'command') {
    return (
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="w-full px-4 sm:px-6 h-13 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => onSelectTab('standings')}
              className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-black text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <img
                src={appLogoSrc || APP_LOGO_URL}
                alt={s.appTitle}
                referrerPolicy="no-referrer"
                className="h-7 w-auto max-w-[130px] object-contain logo-adaptive shrink-0"
              />
              <span className="hidden sm:inline">{s.appTitle}</span>
            </button>

            <nav aria-label={s.navAriaLabel} className="hidden md:flex items-center gap-1">
              {TAB_ITEMS.map(({ id: tabId, Icon }) => {
                const isActive = activeTab === tabId;
                const isLocked = Boolean(lockedTabs?.[tabId]);
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => onSelectTab(tabId)}
                    className={`h-8 px-3 rounded-md text-xs font-black inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                      isActive
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)] border-[var(--accent-solid)]'
                        : isLocked
                        ? 'bg-transparent border-transparent text-amber-300/85 hover:bg-amber-500/10'
                        : 'bg-transparent border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{s.tabs[tabId]}</span>
                    {isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--epl-emerald)] text-xs font-black text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
                <span>{s.exitFullscreen}</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
                <span>{s.fullscreen}</span>
              </>
            )}
          </button>
        </div>

        <nav
          aria-label={s.quickNavAriaLabel}
          className="md:hidden border-t border-[var(--border-hairline)] px-3 py-1.5 overflow-x-auto flex items-center gap-1.5"
        >
          {TAB_ITEMS.map(({ id: tabId, Icon }) => {
            const isActive = activeTab === tabId;
            const isLocked = Boolean(lockedTabs?.[tabId]);
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onSelectTab(tabId)}
                className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                    : isLocked
                    ? 'text-amber-300/85 bg-[var(--bg-elevated)]'
                    : 'text-[var(--text-secondary)] bg-[var(--bg-elevated)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{s.tabs[tabId]}</span>
                {isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
              </button>
            );
          })}
        </nav>
      </header>
    );
  }

  // CLASSIC LEDGER: Formal Championship Masthead (Desktop uses Sidebar Rail in App.tsx)
  if (uiStyle === 'classic') {
    return (
      <header className="sticky top-0 z-40 border-b-2 border-[var(--epl-emerald)]/35 bg-[var(--bg-surface)]">
        <div className="w-full px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onSelectTab('standings')}
              className="inline-flex items-center gap-3 font-display text-lg sm:text-xl font-black text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <img
                src={appLogoSrc || APP_LOGO_URL}
                alt={s.appTitle}
                referrerPolicy="no-referrer"
                className="h-8 w-auto max-w-[140px] object-contain logo-adaptive shrink-0"
              />
              <span>{s.appTitle}</span>
            </button>
            <span className="hidden md:inline-block h-4 w-px bg-[var(--border-hairline)]" />
            <span className="hidden md:inline text-xs font-black tracking-wide text-[var(--epl-emerald)]">
              {s.tabs[activeTab]}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="h-9 px-3.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-black text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:border-[var(--epl-emerald)]"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
                <span>{s.exitFullscreen}</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
                <span>{s.fullscreen}</span>
              </>
            )}
          </button>
        </div>

        {/* Tablet/Mobile horizontal rail fallback */}
        <nav
          aria-label={s.quickNavAriaLabel}
          className="lg:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 overflow-x-auto flex items-center justify-around gap-1.5"
        >
          {TAB_ITEMS.map(({ id: tabId, Icon }, idx) => {
            const isActive = activeTab === tabId;
            const isLocked = Boolean(lockedTabs?.[tabId]);
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onSelectTab(tabId)}
                className={`h-9 px-3 rounded text-xs font-black inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
                  isActive
                    ? 'bg-[var(--epl-plum)] text-white border-[var(--epl-emerald)]'
                    : isLocked
                    ? 'bg-transparent border-transparent text-amber-400'
                    : 'bg-transparent border-transparent text-[var(--text-secondary)]'
                }`}
              >
                <span className="font-mono-nums text-[10px] opacity-70">0{idx + 1}</span>
                <Icon className="w-3.5 h-3.5" />
                <span>{s.tabs[tabId]}</span>
                {isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
              </button>
            );
          })}
        </nav>
      </header>
    );
  }

  // BROADCAST STUDIO (Default): Sticky TV Studio Header
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
      <div className="w-full px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('standings')}
          className="inline-flex items-center gap-3 font-display text-lg sm:text-2xl font-black tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src={appLogoSrc || APP_LOGO_URL}
            alt={s.appTitle}
            referrerPolicy="no-referrer"
            className="h-9 sm:h-10 w-auto max-w-[165px] object-contain logo-adaptive shrink-0"
          />
          <span className="hidden sm:inline">{s.appTitle}</span>
        </button>

        <nav aria-label={s.navAriaLabel} className="hidden md:flex items-center gap-7">
          {TAB_ITEMS.map(({ id: tabId }) => {
            const isActive = activeTab === tabId;
            const isLocked = Boolean(lockedTabs?.[tabId]);
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onSelectTab(tabId)}
                className={`relative py-5 text-sm sm:text-base font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'text-[var(--text-primary)]'
                    : isLocked
                    ? 'text-amber-300/85 hover:text-amber-200'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{s.tabs[tabId]}</span>
                {isLocked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--epl-emerald)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer bg-[var(--epl-plum)] text-white dark:bg-[var(--accent-solid)] dark:text-[var(--accent-ink)]"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4 shrink-0" />
                <span>{s.exitFullscreen}</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 shrink-0" />
                <span>{s.fullscreen}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <nav
        aria-label={s.quickNavAriaLabel}
        className="md:hidden border-t border-[var(--border-hairline)] px-4 overflow-x-auto flex items-center justify-around gap-2"
      >
        {TAB_ITEMS.map(({ id: tabId }) => {
          const isActive = activeTab === tabId;
          const isLocked = Boolean(lockedTabs?.[tabId]);
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => onSelectTab(tabId)}
              className={`relative py-3 px-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1 ${
                isActive
                  ? 'text-[var(--text-primary)]'
                  : isLocked
                  ? 'text-amber-300/85'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <span>{s.tabs[tabId]}</span>
              {isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--epl-emerald)]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
