import { ReleaseTime } from './ReleaseTime';
import { useEffect, useId, useRef, useState } from 'react';
import { useDeveloperMode } from '../developer-mode';
import { cx } from './cx';

function fineHoverDevice(): boolean {
  try {
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  } catch {
    return false;
  }
}

/** Wordmark with a status light; version lives in a hover/tap tip on that light. */
export function Brand({ className, showDeveloperMode = false }: { className?: string; showDeveloperMode?: boolean }) {
  const [developerMode, setDeveloperMode] = useDeveloperMode();
  const pinned = useRef(false);
  const tipId = useId();
  const rootRef = useRef<HTMLSpanElement>(null);
  const [showVersion, setShowVersion] = useState(false);
  // A tap focuses the dot before click. Focus opens the tip; without this, the
  // click that follows would toggle it straight back shut.
  const suppressToggle = useRef(false);

  useEffect(() => {
    if (!showVersion) {
      return;
    }
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current?.contains(event.target as Node)) {
        return;
      }
      pinned.current = false;
      setShowVersion(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        pinned.current = false;
        setShowVersion(false);
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showVersion]);

  return (
    <div className={cx('flex items-center gap-2.5', className)}>
      <span
        ref={rootRef}
        className="relative inline-flex"
        onMouseEnter={() => {
          if (fineHoverDevice()) {
            setShowVersion(true);
          }
        }}
        onMouseLeave={() => {
          if (fineHoverDevice() && !pinned.current) {
            setShowVersion(false);
          }
        }}
      >
        <button
          type="button"
          className={cx(
            'relative -m-2 flex size-8 items-center justify-center rounded-full',
            'touch-manipulation outline-none',
            'focus-visible:ring-neon/50 focus-visible:ring-2',
          )}
          aria-label={`PodyGuard version ${__APP_VERSION__}`}
          aria-expanded={showVersion}
          aria-controls={showVersion ? tipId : undefined}
          onFocus={() => {
            if (showDeveloperMode) return;
            suppressToggle.current = true;
            setShowVersion(true);
            window.setTimeout(() => {
              suppressToggle.current = false;
            }, 0);
          }}
          onClick={() => {
            if (showDeveloperMode) {
              pinned.current = !pinned.current;
              setShowVersion(pinned.current);
              return;
            }
            if (suppressToggle.current) {
              suppressToggle.current = false;
              return;
            }
            setShowVersion((open) => !open);
          }}
        >
          <span aria-hidden className="relative flex size-2.5 items-center justify-center">
            <span className="absolute size-2.5 animate-ping rounded-full bg-neon/60" />
            <span className="size-1.5 rounded-full bg-neon shadow-[0_0_10px_var(--color-neon)]" />
          </span>
        </button>
        {showVersion ? (
          <span className="absolute top-full left-0 z-20 pt-2">
            <span
              id={tipId}
              role={showDeveloperMode ? "group" : "tooltip"}
              aria-label={showDeveloperMode ? "PodyGuard version and developer settings" : undefined}
              data-testid="app-version"
              className={cx(
                'border-muted/25 bg-void/95 text-neon flex w-44 flex-col gap-2',
                'rounded-md border px-2.5 py-2 font-mono text-[0.7rem]',
                'font-semibold tracking-normal shadow-lg backdrop-blur-md',
              )}
            >
              <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                <span>{import.meta.env.DEV ? 'Local development' : 'v' + __APP_VERSION__}</span>
                <ReleaseTime />
              </span>
              {showDeveloperMode && (
                <button
                  type="button"
                  data-testid="developer-mode-toggle"
                  aria-pressed={developerMode}
                  className="min-h-11 rounded-md border border-muted/25 px-2 text-left text-ink hover:border-neon/50 focus-visible:outline-2 focus-visible:outline-neon"
                  onClick={() => setDeveloperMode(!developerMode)}
                >
                  {developerMode ? 'Developer mode on' : 'Developer mode off'}
                </button>
              )}
            </span>
          </span>
        ) : null}
      </span>
      <span className="font-display text-sm font-semibold tracking-[0.16em] sm:tracking-[0.32em] text-muted uppercase">
        Pody<span className="brand-accent text-neon">Guard</span>
      </span>
    </div>
  );
}
