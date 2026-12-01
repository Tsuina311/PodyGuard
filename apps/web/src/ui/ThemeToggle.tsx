import { Link, useLocation } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { createLucideIcon, MessageSquare, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { readStored, writeStored } from '../device-storage';
import { useFeedback } from '../feedback/FeedbackContext';
import type { FeedbackContextDetails } from '../feedback/types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { AppMenu } from './AppMenu';

const SunsetHorizon = createLucideIcon('SunsetHorizon', [
  ['path', {
    d: 'M6 16a6 6 0 0 1 12 0M2 16h20M12 5v3M4.5 8.5l2 2M19.5 8.5l-2 2',
    key: 'sunset',
  }],
]);

/** Add a theme here and its palette in styles.css; the control arranges itself. */
export const APP_THEMES = [
  { id: 'dark', icon: Moon, switchLabel: 'theme.switchToDark', colorScheme: 'dark', browserColor: '#03060e' },
  { id: 'light', icon: Sun, switchLabel: 'theme.switchToLight', colorScheme: 'light', browserColor: '#f7f9fc' },
  { id: 'sunset', icon: SunsetHorizon, switchLabel: 'theme.switchToSunset', colorScheme: 'dark', browserColor: '#180709' },
] as const;

export type Theme = (typeof APP_THEMES)[number]['id'];

function isTheme(value: unknown): value is Theme {
  return APP_THEMES.some(({ id }) => id === value);
}

const STORAGE_KEY = 'podyguard-theme';
const THEME_EVENT = 'podyguard-theme';

function preferredTheme(): Theme {
  const stored = readStored(STORAGE_KEY);
  if (isTheme(stored)) return stored;
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches
      ? 'light'
      : 'dark';
  } catch {
    return 'dark';
  }
}

function applyTheme(theme: Theme): void {
  const definition = APP_THEMES.find(({ id }) => id === theme)!;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = definition.colorScheme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', definition.browserColor);
}

/** Applies a registered theme and keeps every mounted control in sync. */
export function setAppTheme(theme: Theme): void {
  applyTheme(theme);
  writeStored(STORAGE_KEY, theme);
  document.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));
}

/**
 * Pages opt into the corner toggle individually. The tracker exposes the same
 * control from the match menu instead, so a running game still owns the screen.
 */
export function ThemeToggleCorner({
  feedbackContext,
  placement = 'fixed',
}: {
  feedbackContext?: FeedbackContextDetails;
  placement?: 'fixed' | 'inline';
}) {
  const { t } = useTranslation();
  const { openFeedback } = useFeedback();
  const location = useLocation();
  return (
    <div
      className={
        placement === 'inline'
          ? 'flex shrink-0 items-center gap-2'
          : 'fixed top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] z-50 flex items-center gap-2'
      }
    >
      <Link to="/tools" state={{ returnTo: location.pathname + location.search }} aria-label="Magic Rules and card translation" title="Magic Rules and card translation" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-muted/25 bg-hull/80 text-muted hover:text-neon"><BookOpen size={17} aria-hidden /></Link>
      <AppMenu />
      <LanguageSwitcher align="end" />
      <button
        type="button"
        className="border-muted/25 bg-hull/80 text-muted hover:text-neon hover:border-neon/40 inline-flex size-11 shrink-0 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition-transform active:scale-[0.97]"
        aria-label={t('feedback.open')}
        title={t('feedback.open')}
        onClick={() => openFeedback(feedbackContext)}
      >
        <MessageSquare size={17} aria-hidden />
      </button>
      <ThemeToggle />
    </div>
  );
}

export function ThemeToggle() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<Theme>(() => preferredTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    function onExternal(event: Event) {
      const next = (event as CustomEvent<Theme>).detail;
      if (isTheme(next)) {
        setTheme(next);
      }
    }
    document.addEventListener(THEME_EVENT, onExternal);
    function onStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY && isTheme(event.newValue)) setTheme(event.newValue);
    }
    window.addEventListener('storage', onStorage);
    return () => {
      document.removeEventListener(THEME_EVENT, onExternal);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const activeIndex = APP_THEMES.findIndex(({ id }) => id === theme);
  const nextTheme = APP_THEMES[(activeIndex + 1) % APP_THEMES.length]!;
  const switchLabel = t(nextTheme.switchLabel);
  // Equally spaced vertices: a triangle today, a polygon for future themes.
  const positions = APP_THEMES.map((_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / APP_THEMES.length;
    return {
      left: `${50 + Math.cos(angle) * 25}%`,
      top: `${50 + Math.sin(angle) * 25}%`,
    };
  });

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={switchLabel}
      title={switchLabel}
      onClick={() => setAppTheme(nextTheme.id)}
      style={{ '--theme-count': APP_THEMES.length } as CSSProperties}
    >
      <span aria-hidden className="theme-toggle__thumb" style={positions[activeIndex]} />
      {APP_THEMES.map(({ id, icon: Icon }, index) => (
        <span key={id} aria-hidden className="theme-toggle__icon" data-active={id === theme} style={positions[index]}>
          <Icon size={13} />
        </span>
      ))}
    </button>
  );
}
