import { useLayoutEffect, useRef } from 'react';

const reducedMotion = '(prefers-reduced-motion: reduce)';
const easeOut = 'cubic-bezier(0.2, 0, 0, 1)';
const entry = [{ opacity: 0.88 }, { opacity: 1 }];

function observePreference(query: MediaQueryList, cancel: () => void) {
  const onChange = () => {
    if (query.matches) cancel();
  };
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

export function useRouteMotion<T extends HTMLElement = HTMLElement>(pathname: string) {
  const ref = useRef<T>(null);
  const previous = useRef(pathname);
  useLayoutEffect(() => {
    const changed = previous.current !== pathname;
    previous.current = pathname;
    const element = ref.current;
    if (!changed || !element || typeof element.animate !== 'function') return;
    const preference = window.matchMedia(reducedMotion);
    if (preference.matches) return;
    const animation = element.animate(entry, { duration: 140, easing: easeOut });
    const stop = observePreference(preference, () => animation.cancel());
    return () => {
      stop();
      animation.cancel();
    };
  }, [pathname]);
  return ref;
}

function visible(rect: DOMRect) {
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > 0 &&
    rect.top < window.innerHeight &&
    rect.right > 0 &&
    rect.left < window.innerWidth
  );
}

export function useListMotion(ids: readonly string[]) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef<Map<string, DOMRect> | null>(null);
  const scroll = useRef({ x: 0, y: 0 });
  const signature = JSON.stringify(ids);

  useLayoutEffect(() => {
    const current = new Map<string, DOMRect>();
    const animations: Animation[] = [];
    const old = previous.current;
    const sameScroll = scroll.current.x === window.scrollX && scroll.current.y === window.scrollY;
    const preference = window.matchMedia(reducedMotion);
    for (const element of ref.current?.querySelectorAll<HTMLElement>('[data-motion-key]') ?? []) {
      const key = element.dataset.motionKey;
      if (!key) continue;
      const rect = element.getBoundingClientRect();
      current.set(key, rect);
      if (!old || preference.matches || !visible(rect) || typeof element.animate !== 'function')
        continue;
      const before = old.get(key);
      if (!before) {
        animations.push(element.animate(entry, { duration: 160, easing: easeOut }));
      } else if (sameScroll && visible(before)) {
        const dx = before.left - rect.left;
        const dy = before.top - rect.top;
        // Small local moves only; large filter jumps resolve immediately.
        if (Math.max(Math.abs(dx), Math.abs(dy)) <= 240 && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
          animations.push(
            element.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], {
              duration: 180,
              easing: easeOut,
            })
          );
        }
      }
    }
    previous.current = current;
    scroll.current = { x: window.scrollX, y: window.scrollY };
    const cancel = () => animations.forEach((animation) => animation.cancel());
    const stop = observePreference(preference, cancel);
    return () => {
      stop();
      cancel();
    };
  }, [signature]);
  return ref;
}
