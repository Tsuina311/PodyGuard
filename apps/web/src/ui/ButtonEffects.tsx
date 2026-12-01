import { useEffect } from 'react';

/** Shared feedback for buttons and selection tiles, including portal controls. */
export function ButtonEffects() {
  useEffect(() => {
    const pending = new Map<HTMLElement, ReturnType<typeof setTimeout>>();

    function illuminate(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>(
        'button, a[role="button"], summary[role="button"], [data-glass-button]',
      );
      if (
        !button ||
        button.matches(':disabled, [aria-disabled="true"], .theme-toggle') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) return;

      // Labels forward a second click to their radio; keep one sweep per tap.
      if (event.target instanceof HTMLInputElement && pending.has(button)) return;

      clearTimeout(pending.get(button));
      // Restart the sweep even when the same control is tapped rapidly.
      button.removeAttribute('data-glass-press');
      void button.offsetWidth;
      button.setAttribute('data-glass-press', '');
      pending.set(button, setTimeout(() => {
        button.removeAttribute('data-glass-press');
        pending.delete(button);
      }, 650));
    }

    // Capture before an action changes the page; keyboard activation also clicks.
    document.addEventListener('click', illuminate, true);
    return () => {
      document.removeEventListener('click', illuminate, true);
      pending.forEach((timer, button) => {
        clearTimeout(timer);
        button.removeAttribute('data-glass-press');
      });
    };
  }, []);

  return null;
}
