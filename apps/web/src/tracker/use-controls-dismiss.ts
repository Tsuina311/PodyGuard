import { useLayoutEffect, useRef, type RefObject } from 'react';

/** Capture dismissal before document-level feedback and React event delegation. */
export function useControlsDismiss({ surface, active, blocked, onDismiss }: {
  surface: RefObject<HTMLElement | null>;
  active: boolean;
  blocked: boolean;
  onDismiss: () => void;
}) {
  const latest = useRef({ active, blocked, onDismiss });
  useLayoutEffect(() => { latest.current = { active, blocked, onDismiss }; });

  useLayoutEffect(() => {
    let pointer: number | null = null;
    let consumeClick = false;
    let expiry = 0;
    const stop = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const outsideButtons = (target: EventTarget | null) => target instanceof Element
      && surface.current?.contains(target)
      && !target.closest('button:not([data-life-button]), a, input, select, textarea, [role="button"]');
    const clearClick = () => { consumeClick = false; window.clearTimeout(expiry); };
    const down = (event: PointerEvent) => {
      if (pointer !== null) { stop(event); return; }
      clearClick(); // A deliberate new tap is never swallowed by the previous one.
      if (!latest.current.active || latest.current.blocked || !outsideButtons(event.target)) return;
      pointer = event.pointerId;
      consumeClick = true;
      stop(event);
      try { surface.current?.setPointerCapture(event.pointerId); } catch { /* Synthetic/cancelled pointer. */ }
      // Keep controls mode (and disabled life hit-testing) until release.
    };
    const move = (event: PointerEvent) => { if (pointer !== null) stop(event); };
    const finish = (event: PointerEvent) => {
      if (pointer === null || event.pointerId !== pointer) return;
      stop(event);
      pointer = null;
      latest.current.onDismiss();
      // Some browsers omit click after preventDefault; do not retain a stale guard.
      expiry = window.setTimeout(clearClick, 500);
    };
    const mouse = (event: MouseEvent) => { if (consumeClick) stop(event); };
    const click = (event: MouseEvent) => {
      if (consumeClick && event.detail !== 0) {
        stop(event);
        clearClick();
      } else if (latest.current.active && !latest.current.blocked && outsideButtons(event.target)) {
        stop(event);
        latest.current.onDismiss();
      }
    };
    const capture = { capture: true, passive: false };
    window.addEventListener('pointerdown', down, capture);
    window.addEventListener('pointermove', move, capture);
    window.addEventListener('pointerup', finish, capture);
    window.addEventListener('pointercancel', finish, capture);
    window.addEventListener('mousedown', mouse, capture);
    window.addEventListener('mouseup', mouse, capture);
    window.addEventListener('click', click, capture);
    return () => {
      clearClick();
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', finish, true);
      window.removeEventListener('pointercancel', finish, true);
      window.removeEventListener('mousedown', mouse, true);
      window.removeEventListener('mouseup', mouse, true);
      window.removeEventListener('click', click, true);
    };
  }, [surface]);
}
