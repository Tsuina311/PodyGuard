import { useTranslation } from 'react-i18next';
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs';

/** One entry per screen; mode choices and setup phases are page content. */
export function GameSetupBreadcrumbs({
  screen,
  onEditSetup,
  className,
}: {
  screen: 'setup' | 'preparation' | 'limited';
  onEditSetup?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const state = { homeTab: 'play', formatTab: screen === 'limited' ? 'limited' : 'constructed', resumeSetup: true };
  const items: BreadcrumbItem[] = [
    { label: t('navigation.home'), to: '/', state },
  ];
  if (screen === 'preparation') {
    items.push({ label: t('matchConfig.title'), to: '/match-config', onClick: onEditSetup });
  }
  items.push({ label: t(screen === 'setup' ? 'matchConfig.title' : screen === 'limited' ? 'breadcrumbs.limitedGame' : 'breadcrumbs.preparation') });

  return <Breadcrumbs items={items} className={className} />;
}
