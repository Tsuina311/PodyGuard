import { useId, useRef, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** On-demand guidance, with native outside-click and Escape dismissal. */
export function InfoTip({ topic, children }: { topic: string; children: ReactNode }) {
  const { t } = useTranslation();
  const id = useId();
  const popup = useRef<HTMLSpanElement>(null);
  return <span className="inline-flex align-middle normal-case tracking-normal">
    <button type="button" popoverTarget={id}
      aria-label={t('common.moreInformation', { topic })}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-neon/10 hover:text-ink focus-visible:outline-2 focus-visible:outline-neon"
      onClick={event => {
        if (!popup.current) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const width = Math.min(288, window.innerWidth - 32);
        popup.current.style.left = Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)) + 'px';
        const top = Math.max(16, Math.min(rect.bottom + 8, window.innerHeight - 160));
        popup.current.style.top = top + 'px';
        popup.current.style.maxHeight = Math.max(0, window.innerHeight - top - 16) + 'px';
      }}>
      <Info size={15} aria-hidden />
    </button>
    <span ref={popup} id={id} popover="auto" role="note"
      className="fixed m-0 max-h-[calc(100dvh-2rem)] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-muted/30 bg-void px-4 py-3 text-left font-sans text-sm leading-relaxed font-normal text-ink shadow-xl"
      style={{ right: 'auto', bottom: 'auto' }}>
      {children}
    </span>
  </span>;
}
