import type { CSSProperties } from 'react';
import { cx } from '../ui/cx';

/** Outline and halo share one seat color; teammates retain a translucent fill. */
export function neonLifeAppearance(colors: readonly string[]): { className: string; style: CSSProperties } {
  const accent = colors[0] ?? 'var(--color-neon)';
  const shared = colors.length > 1;
  return {
    className: cx('life-total font-display font-bold tabular-nums', shared && 'life-total--team'),
    style: {
      color: 'transparent',
      // Space Grotesk's tabular 1 has overlapping stem/foot outlines.
      // Its proportional glyph has a clean silhouette with no crossed stroke.
      fontVariantNumeric: 'lining-nums proportional-nums',
      WebkitTextStroke: 'max(2px, 0.02em) ' + accent,
      textShadow: '0 0 0.035em color-mix(in srgb, ' + accent + ' 90%, transparent), '
        + '0 0 0.12em color-mix(in srgb, ' + accent + ' 75%, transparent), '
        + '0 0 0.3em color-mix(in srgb, ' + accent + ' 35%, transparent), '
        + '0 0 0.05em rgba(0,0,0,.8)',
      ...(shared ? {
        backgroundImage: 'linear-gradient(90deg, ' + colors.map(color => 'color-mix(in srgb, ' + color + ' 25%, transparent)').join(', ') + ')',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
      } : {}),
    },
  };
}

export function NeonLifeTotal({ value, colors, className }: {
  value: number; colors: readonly string[]; className?: string;
}) {
  const appearance = neonLifeAppearance(colors);
  return <p className={cx(appearance.className, className)} style={appearance.style}>{value}</p>;
}
