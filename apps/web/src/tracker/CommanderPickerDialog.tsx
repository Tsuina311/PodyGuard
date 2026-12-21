import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type Props = {
  title: string;
  children: ReactNode;
  actions: ReactNode;
};

/** Text entry follows the phone keyboard, independent of board and seat turns. */
export function CommanderPickerDialog({ title, children, actions }: Props) {
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const element = panel.current;
    if (!viewport || !element) return;

    // Mobile browsers can pan the visual viewport as well as shrink it on focus.
    const fit = () => {
      element.style.top = `${viewport.offsetTop}px`;
      element.style.left = `${viewport.offsetLeft}px`;
      element.style.width = `${viewport.width}px`;
      element.style.height = `${viewport.height}px`;
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 bg-void/95 backdrop-blur-sm">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="fixed top-0 left-0 flex h-dvh w-full flex-col pt-[max(0.5rem,env(safe-area-inset-top))] pr-[env(safe-area-inset-right)] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)]"
      >
        <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col px-4">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1">
            <h2 className="mb-3 text-lg leading-tight font-semibold break-words">{title}</h2>
            {children}
          </div>
          <div className="flex shrink-0 gap-2 border-t border-muted/20 pt-2">{actions}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
