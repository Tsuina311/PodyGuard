import { Brand } from './Brand';
import { useEffect, useState, type CSSProperties } from 'react';
import { createLucideIcon, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { readStored, writeStored } from '../device-storage';
import type { FeedbackContextDetails } from '../feedback/types';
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

/** Shared page bar; active trackers keep their own match controls. */
export function ThemeToggleCorner({ feedbackContext, onActiveMatchChange }: {
  feedbackContext?: FeedbackContextDetails;
  onActiveMatchChange?: () => void;
  placement?: 'fixed' | 'inline';
}) {
  return (
    <header className="app-topbar sticky top-0 z-50 order-first -mx-5 shrink-0 pt-[env(safe-area-inset-top)]">
      <div className="relative flex h-[4.25rem] items-start justify-between gap-2 px-4 sm:px-5">
        <div aria-hidden className="app-topbar__surface pointer-events-none absolute inset-0">
          <div className="app-topbar__wordmark-surface" />
          <svg className="app-topbar__curve" viewBox="0 0 128 76" fill="none">
            <path d="M0 0H94.5A33.5 33.5 0 0 1 128 33.5V34A33.5 33.5 0 0 1 94.5 67.5H33.5A33.5 33.5 0 0 1 4.917 51.5H0Z" className="app-topbar__fill" />
            <path d="M0 51.5H4.917A33.5 33.5 0 0 0 33.5 67.5H94.5A33.5 33.5 0 0 0 128 34" className="app-topbar__edge" />
          </svg>
        </div>
        <Brand className="relative mt-4 min-w-0" />
        <div className="relative flex h-16 shrink-0 items-center gap-1">
          <AppMenu feedbackContext={feedbackContext} onActiveMatchChange={onActiveMatchChange} />
          <ThemeToggle />
        </div>
      </div>
    </header>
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
