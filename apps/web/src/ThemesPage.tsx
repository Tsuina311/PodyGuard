import { Check, Palette } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MANA_THEMES, setAppTheme, ThemeToggleCorner, useAppTheme } from './ui/ThemeToggle';
import { cx } from './ui/cx';

export function ThemesPage() {
  const { t } = useTranslation();
  const selectedTheme = useAppTheme();

  return <>
    <ThemeToggleCorner />
    <header className="space-y-2">
      <div className="text-neon flex items-center gap-2 text-sm font-semibold">
        <Palette size={18} aria-hidden />{t('theme.fiveColors')}
      </div>
      <h1 className="font-display text-3xl font-bold">{t('theme.alternatives')}</h1>
      <p className="text-muted text-sm">{t('theme.description')}</p>
    </header>
    <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label={t('theme.alternatives')}>
      {MANA_THEMES.map(({ id, icon: Icon, browserColor, accent, surface, ink }) => {
        const selected = id === selectedTheme;
        return <button key={id} type="button" aria-pressed={selected}
          onClick={() => setAppTheme(id)}
          className={cx('overflow-hidden rounded-2xl border-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon',
            selected ? 'border-neon shadow-[0_0_24px_-12px_var(--color-neon)]' : 'border-muted/25 hover:border-muted/60')}
          style={{ backgroundColor: browserColor, color: ink }}>
          <div className="flex items-center gap-4 p-5" style={{ background: `radial-gradient(ellipse at top right, ${accent}30, transparent 75%)` }}>
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full border" style={{ color: accent, backgroundColor: surface, borderColor: `${accent}60` }}>
              <Icon size={28} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl font-bold">{t(`theme.${id}.name`)}</span>
              <span className="mt-1 block text-sm opacity-80">{t(`theme.${id}.description`)}</span>
            </span>
            {selected ? <Check size={22} aria-hidden className="shrink-0" style={{ color: accent }} /> : null}
          </div>
          <div className="flex items-center justify-between gap-3 px-5 py-3 text-xs font-semibold" style={{ backgroundColor: surface, color: accent }}>
            <span>{t(selected ? 'theme.selected' : 'theme.apply')}</span>
            <span aria-hidden className="flex gap-1.5">
              {[ink, accent, browserColor].map(color => <span key={color} className="size-3 rounded-full border" style={{ backgroundColor: color, borderColor: `${accent}60` }} />)}
            </span>
          </div>
        </button>;
      })}
    </div>
    <p className="text-muted text-sm">{t('theme.originalsHint')}</p>
  </>;
}
