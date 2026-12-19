import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, CircleUserRound, History, Menu, MessageSquare, Monitor, Palette, Play, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFeedback } from '../feedback/FeedbackContext';
import type { FeedbackContextDetails } from '../feedback/types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ReleaseTime } from './ReleaseTime';
import { RecentEvents } from '../RecentEvents';
import { OngoingGame } from '../OngoingGame';
import { loadLocalLimitedSession, localLimitedSessionActive } from '../limited/local-limited';
import { SendToScreenButton } from '../link-transfer/SendToScreen';
import { currentScreenDestination } from '../link-transfer/links';

/** Available on ordinary pages; tracker chrome remains inside its match menu. */
export function AppMenu({ feedbackContext, onActiveMatchChange }: {
  feedbackContext?: FeedbackContextDetails;
  onActiveMatchChange?: () => void;
}) {
  const { openFeedback } = useFeedback();
  const { t } = useTranslation();
  const location = useLocation();
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (ref.current) ref.current.open = false; }, [location.pathname, location.search]);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node) && !(event.target as Element).closest('[role="listbox"]')) ref.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const linkClass = 'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 font-semibold text-ink hover:bg-neon/10 focus-visible:outline-2 focus-visible:outline-neon';
  return <details ref={ref} className="relative" onToggle={event => setOpen(event.currentTarget.open)} onKeyDown={event => {
    if (event.key === 'Escape' && ref.current) {
      ref.current.open = false;
      ref.current.querySelector('summary')?.focus();
    }
  }}>
    <summary role="button" aria-label={t('navigation.menu')} title={t('navigation.menu')}
      className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-muted/25 bg-hull/90 text-ink shadow-sm backdrop-blur-md hover:border-neon/50 focus-visible:outline-2 focus-visible:outline-neon [&::-webkit-details-marker]:hidden">
      <Menu size={20} aria-hidden />
    </summary>
    <nav aria-label={t('navigation.menu')} onClick={event => {
      if ((event.target as Element).closest('a') && ref.current) ref.current.open = false;
    }} className="absolute -right-14 top-full mt-2 z-50 max-h-[calc(100dvh-5rem-env(safe-area-inset-top))] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-muted/30 bg-void p-2 shadow-xl">
      <div className="mb-1 border-b border-muted/20 pb-1">
        {([['profile', CircleUserRound], ['history', History]] as const).map(([section, Icon]) => (
          <Link key={section} to={'/' + section} className={linkClass}
            aria-label={t('navigation.' + section)} aria-current={location.pathname === '/' + section ? 'page' : undefined}>
            <Icon size={20} className="shrink-0 text-neon" aria-hidden />
            <span>{t('navigation.' + section)}
              <span className="block text-xs font-normal text-muted">{t('navigation.' + section + 'Hint')}</span>
            </span>
          </Link>
        ))}
      </div>
      <Link to="/account" className={linkClass}><Users size={18} aria-hidden />{t('navigation.playgroups')}</Link>
      <Link to="/players" className={linkClass}><Users size={18} aria-hidden />{t('devicePlayers.title')}</Link>
      <Link to="/themes" className={linkClass}><Palette size={18} aria-hidden />{t('theme.alternatives')}</Link>
      <Link to="/display" className={linkClass}><Monitor size={18} aria-hidden />{t('eventMonitor.title')}</Link>
      <SendToScreenButton destination={currentScreenDestination(location.pathname + location.search + location.hash)} />
      <Link to="/tools" state={{ returnTo: location.pathname + location.search }} className={linkClass}>
        <BookOpen size={18} aria-hidden />{t('tracker.magicRules.title')}
      </Link>
      <Link to="/artwork-quiz" className={linkClass}><Play size={18} aria-hidden />{t('artQuiz.title')}</Link>
      <button type="button" className={linkClass + ' w-full text-left'} onClick={() => {
        if (ref.current) ref.current.open = false;
        openFeedback(feedbackContext);
      }}><MessageSquare size={18} aria-hidden />{t('feedback.open')}</button>
      <div className="flex items-center justify-between px-3 py-2 text-sm text-muted">
        <span>{t('common.language')}</span><LanguageSwitcher align="end" />
      </div>
      {open && <>
        <OngoingGame onChange={onActiveMatchChange} />
        {localLimitedSessionActive(loadLocalLimitedSession()) && (
          <Link to="/limited" className={linkClass}>
            <Play size={18} aria-hidden />{t('home.resumeLimited')}
          </Link>
        )}
        <RecentEvents />
      </>}
      <div className="mt-2 border-t border-muted/20 pt-2">
        <Link to="/wake" data-testid="wake-demo-link" className={linkClass}>Wake demo</Link>
        <div className="flex flex-wrap gap-x-2 px-3 py-2 font-mono text-xs text-muted">
          <span>{import.meta.env.DEV ? 'Local development' : 'v' + __APP_VERSION__}</span><ReleaseTime />
        </div>
      </div>
    </nav>
  </details>;
}
