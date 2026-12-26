import { useLayoutEffect, useRef } from 'react';

const openPanels: HTMLElement[] = [];
const selectors =
  'button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex="0"]';

export function useModalFocus(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!open || !panel) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openPanels.push(panel);
    const active = () => openPanels[openPanels.length - 1] === panel;
    const tabbables = () =>
      Array.from(panel.querySelectorAll<HTMLElement>(selectors)).filter(
        (item) =>
          !item.closest('[hidden],[inert],[aria-hidden="true"]') &&
          item.tabIndex >= 0 &&
          getComputedStyle(item).visibility !== 'hidden'
      );
    const initial = panel.querySelector<HTMLElement>('[data-modal-initial-focus]:not([disabled])');
    (initial ?? panel).focus({ preventScroll: true });
    const handleKey = (event: KeyboardEvent) => {
      if (!active()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close.current();
      } else if (event.key === 'Tab') {
        const items = tabbables();
        const first = items[0],
          last = items.at(-1);
        if (!first || !last) {
          event.preventDefault();
          return;
        }
        const current = document.activeElement;
        if (
          event.shiftKey &&
          (current === first || current === panel || !panel.contains(current))
        ) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (current === last || !panel.contains(current))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    const containFocus = (event: FocusEvent) => {
      if (active() && event.target instanceof Node && !panel.contains(event.target))
        panel.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('focusin', containFocus);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('focusin', containFocus);
      const wasTop = active();
      const index = openPanels.indexOf(panel);
      if (index >= 0) openPanels.splice(index, 1);
      if (wasTop && previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [open]);
  return ref;
}
