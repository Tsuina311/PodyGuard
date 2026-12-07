import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MANA_THEMES, setAppTheme, ThemeToggleCorner, useAppTheme } from './ui/ThemeToggle';
import { cx } from './ui/cx';

const vertices = MANA_THEMES.map((_, index) => {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / MANA_THEMES.length;
  return { x: 50 + 34 * Math.cos(angle), y: 50 + 34 * Math.sin(angle) };
});
const starPoints = [0, 2, 4, 1, 3].map(index => {
  const { x, y } = vertices[index]!;
  return `${x},${y}`;
}).join(' ');

export function ThemesPage() {
  const { t } = useTranslation();
  const selectedTheme = useAppTheme();

  return <>
    <ThemeToggleCorner />
    <h1 className="font-display text-center text-3xl font-bold">{t('theme.alternatives')}</h1>
    <div className="relative mx-auto aspect-square w-full max-w-sm" role="group" aria-label={t('theme.fiveColors')}>
      <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full text-neon">
        <circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="0.35" />
        <polygon points={starPoints} fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.55" strokeWidth="0.55" />
      </svg>
      {MANA_THEMES.map(({ id, icon: Icon, accent, surface, ink }, index) => {
        const selected = id === selectedTheme;
        const { x, y } = vertices[index]!;
        const name = t(`theme.${id}.name`);
        return <button
          key={id}
          type="button"
          aria-pressed={selected}
          title={t(`theme.${id}.description`)}
          onClick={() => setAppTheme(id)}
          className={cx(
            'absolute flex size-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-1 rounded-full border-2 font-semibold transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon sm:size-20',
            selected && 'ring-2 ring-neon ring-offset-2 ring-offset-void',
          )}
          style={{ left: `${x}%`, top: `${y}%`, backgroundColor: surface, color: ink, borderColor: accent, boxShadow: `0 0 24px ${accent}45` }}
        >
          <Icon size={24} aria-hidden style={{ color: accent }} />
          <span className="text-[0.6875rem] leading-none">{name}</span>
          {selected && <span className="absolute -top-1 -right-1 rounded-full bg-neon p-1 text-void">
            <Check size={12} aria-hidden />
          </span>}
        </button>;
      })}
    </div>
  </>;
}
