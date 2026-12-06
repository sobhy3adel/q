let installed = false;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

export function installAntiExtractGuards(): void {
  if (installed || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  installed = true;

  document.addEventListener(
    'contextmenu',
    (ev) => {
      if (isEditableTarget(ev.target)) return;
      ev.preventDefault();
    },
    true
  );

  document.addEventListener(
    'keydown',
    (ev) => {
      const key = (ev.key || '').toUpperCase();
      const ctrlOrMeta = ev.ctrlKey || ev.metaKey;

      if (key === 'F12') {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }

      if (ctrlOrMeta && ev.shiftKey && (key === 'I' || key === 'J' || key === 'C' || key === 'K')) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }

      if (ctrlOrMeta && ev.altKey && (key === 'I' || key === 'J' || key === 'C')) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }

      if (ctrlOrMeta && (key === 'U' || key === 'S')) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    },
    true
  );
}
