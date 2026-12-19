import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Breadcrumbs } from './Breadcrumbs';

/** A consistent route back to the main menu on every ordinary page. */
export function PageBreadcrumbs() {
  const { pathname, search } = useLocation();
  const { t } = useTranslation();
  // Setup pages already show their full, state-preserving breadcrumb trail.
  if (['/', '/match', '/match-config', '/limited'].includes(pathname)) return null;
  const section = pathname.split('/')[1] ?? '';
  const labels: Record<string, string> = {
    profile: t('navigation.profile'),
    history: t('navigation.history'),
    account: new URLSearchParams(search).has('guest') ? t('navigation.history') : t('navigation.playgroups'),
    playgroups: t('navigation.playgroups'),
    players: t('devicePlayers.title'),
    themes: t('theme.alternatives'),
    tools: t('tracker.magicRules.title'),
    display: t('eventMonitor.title'),
    connectivity: t('connectivity.title'),
    nights: t('invitationPlan.title', { defaultValue: 'Game night' }),
    host: t('home.hostEvent'),
    e: t('join.joinEvent'),
    watch: t('home.eventGame'),
    admin: 'Admin',
    wake: 'Wake demo',
    'artwork-quiz': t('artQuiz.title'),
    'send-to-screen': t('eventMonitor.title'),
  };
  return <Breadcrumbs className={pathname === '/tools' ? 'shrink-0 px-4' : 'shrink-0'} items={[
    { label: t('navigation.home'), to: '/' },
    { label: labels[section] ?? t('app.notFound') },
  ]} />;
}
