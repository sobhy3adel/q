import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Columns2,
  Gamepad2,
  LayoutPanelLeft,
  Lock,
  Moon,
  Palette,
  Sun,
  Tv,
} from 'lucide-react';
import { ColorMode, Language, UiStyleId } from '../types/league';
import { getStrings } from '../utils/i18n';

interface ThemePickerProps {
  uiStyle: UiStyleId;
  onChangeUiStyle: (uiStyle: UiStyleId) => void;
  colorMode: ColorMode;
  onChangeColorMode: (mode: ColorMode) => void;
  lang: Language;
  compact?: boolean;
  lockedStyles?: boolean;
  onLockedStyleClick?: () => void;
}

const UI_OPTIONS: {
  id: UiStyleId;
  Icon: React.FC<{ className?: string }>;
  swatches: { dark: [string, string]; light: [string, string] };
}[] = [
  {
    id: 'broadcast',
    Icon: Tv,
    swatches: { dark: ['#37003c', '#00ff87'], light: ['#efedf4', '#00e67a'] },
  },
  {
    id: 'classic',
    Icon: LayoutPanelLeft,
    swatches: { dark: ['#101b36', '#f4c145'], light: ['#f2ede0', '#162850'] },
  },
  {
    id: 'ps5',
    Icon: Gamepad2,
    swatches: { dark: ['#0a142d', '#38bdf8'], light: ['#eef3fb', '#0284c7'] },
  },
  {
    id: 'command',
    Icon: Columns2,
    swatches: { dark: ['#121821', '#22d3ee'], light: ['#f2f5f9', '#0f766e'] },
  },
];

const MiniLayoutWireframe: React.FC<{ id: UiStyleId; active: boolean }> = ({ id, active }) => {
  const accent = active ? 'bg-[var(--accent-ink)]' : 'bg-[var(--epl-emerald)]';
  const muted = active ? 'bg-[var(--accent-ink)]/35' : 'bg-[var(--text-muted)]/35';

  if (id === 'broadcast') {
    return (
      <div className="w-11 h-8 rounded border border-current/25 p-1 flex flex-col gap-0.5 shrink-0">
        <div className={`h-1.5 w-full rounded-[2px] ${accent}`} />
        <div className={`h-1.5 w-10/12 rounded-[2px] ${muted}`} />
        <div className={`h-1.5 w-full rounded-[2px] ${muted}`} />
      </div>
    );
  }
  if (id === 'classic') {
    return (
      <div className="w-11 h-8 rounded border border-current/25 p-1 flex gap-1 shrink-0">
        <div className={`w-2.5 h-full rounded-[1px] ${accent}`} />
        <div className="flex-1 flex flex-col gap-0.5">
          <div className={`h-2 w-full rounded-[1px] ${muted}`} />
          <div className={`flex-1 w-full rounded-[1px] ${muted}`} />
        </div>
      </div>
    );
  }
  if (id === 'ps5') {
    return (
      <div className="w-11 h-8 rounded-lg border border-current/25 p-1 flex flex-col gap-1 shrink-0">
        <div className={`h-1.5 w-8 mx-auto rounded-full ${accent}`} />
        <div className="grid grid-cols-2 gap-0.5 flex-1">
          <div className={`rounded ${muted}`} />
          <div className={`rounded ${muted}`} />
        </div>
      </div>
    );
  }
  return (
    <div className="w-11 h-8 rounded border border-current/25 p-1 flex gap-1 shrink-0">
      <div className="flex-1 grid grid-cols-2 gap-0.5">
        <div className={`rounded-[2px] ${muted}`} />
        <div className={`rounded-[2px] ${muted}`} />
        <div className={`rounded-[2px] ${muted}`} />
        <div className={`rounded-[2px] ${muted}`} />
      </div>
      <div className={`w-3 h-full rounded-[2px] ${accent}`} />
    </div>
  );
};

export const ThemePicker: React.FC<ThemePickerProps> = ({
  uiStyle,
  onChangeUiStyle,
  colorMode,
  onChangeColorMode,
  lang,
  compact = false,
  lockedStyles = false,
  onLockedStyleClick,
}) => {
  const s = getStrings(lang);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (ev: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeOpt = UI_OPTIONS.find((opt) => opt.id === uiStyle) || UI_OPTIONS[0];
  const ActiveIcon = activeOpt.Icon;

  return (
    <div ref={rootRef} className="relative shrink-0 flex items-center gap-1.5">
      {/* Direct Quick Light/Dark Toggle */}
      <button
        type="button"
        onClick={() => onChangeColorMode(colorMode === 'dark' ? 'light' : 'dark')}
        title={colorMode === 'dark' ? s.toolbar.lightTheme : s.toolbar.darkTheme}
        aria-label={colorMode === 'dark' ? s.toolbar.lightTheme : s.toolbar.darkTheme}
        className="h-9 w-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
      >
        {colorMode === 'dark' ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-[var(--epl-plum)]" />
        )}
      </button>

      {/* Interface + Mode Picker Popover Trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${s.toolbar.uiStyleLabel}: ${s.toolbar.uiStyles[uiStyle].name}`}
        title={`${s.toolbar.uiStyleLabel}: ${s.toolbar.uiStyles[uiStyle].name}`}
        className={`h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
          compact ? 'w-9' : 'px-2.5'
        }`}
      >
        <ActiveIcon className="w-4 h-4 text-[var(--epl-emerald)] shrink-0" />
        {!compact && (
          <span className="hidden xl:inline text-xs font-bold whitespace-nowrap">
            {s.toolbar.uiStyles[uiStyle].name}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={s.toolbar.uiStyleLabel}
          className="absolute end-0 top-full mt-1.5 z-[75] max-w-[calc(100vw-1.5rem)] w-[300px] sm:w-[320px] max-h-[75vh] overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl p-3 space-y-3"
        >
          {/* Mode Switcher: Light / Dark for ANY Interface */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-black text-[var(--text-muted)]">
              <span>{s.toolbar.colorModeLabel}</span>
              <span>{s.toolbar.colorModes[colorMode]}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => onChangeColorMode('light')}
                className={`h-8 rounded-md text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  colorMode === 'light'
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{s.toolbar.colorModes.light}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeColorMode('dark')}
                className={`h-8 rounded-md text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  colorMode === 'dark'
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{s.toolbar.colorModes.dark}</span>
              </button>
            </div>
          </div>

          {/* 4 Completely Distinct Interface Architectures */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-black text-[var(--text-muted)]">
              <Palette className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
              <span>{s.toolbar.uiStyleLabel}</span>
            </div>

            <div className="space-y-1.5">
              {UI_OPTIONS.map((opt) => {
                const selected = opt.id === uiStyle;
                const isProLocked = Boolean(lockedStyles && opt.id !== 'broadcast');
                const copy = s.toolbar.uiStyles[opt.id];
                const swatches = colorMode === 'light' ? opt.swatches.light : opt.swatches.dark;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (isProLocked) {
                        setOpen(false);
                        onLockedStyleClick?.();
                        return;
                      }
                      onChangeUiStyle(opt.id);
                      setOpen(false);
                    }}
                    className={`w-full p-2 rounded-lg text-start flex items-center gap-2.5 cursor-pointer transition-colors border ${
                      selected
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)] border-[var(--accent-solid)]'
                        : isProLocked
                        ? 'bg-[var(--bg-elevated)]/65 text-[var(--text-primary)] border-amber-400/30 hover:border-amber-400/60'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--epl-emerald)]/60'
                    }`}
                  >
                    <MiniLayoutWireframe id={opt.id} active={selected} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black flex items-center gap-1.5">
                        <span className="truncate">{copy.name}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        {isProLocked && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 text-[9px] font-black shrink-0">
                            <Lock className="w-2.5 h-2.5" />
                            <span>{s.trial.proBadge}</span>
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-[10px] leading-snug line-clamp-2 ${
                          selected ? 'text-[var(--accent-ink)]/80 font-bold' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {copy.desc}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full border border-black/25"
                        style={{ backgroundColor: swatches[0] }}
                      />
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full border border-black/25"
                        style={{ backgroundColor: swatches[1] }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
