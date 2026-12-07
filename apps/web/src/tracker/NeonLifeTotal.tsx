import { useId, type CSSProperties } from 'react';
import { cx } from '../ui/cx';

/** Outline and halo share one seat color; teammates retain a translucent fill. */
export function neonLifeAppearance(colors: readonly string[]): { className: string; style: CSSProperties } {
  const accent = colors[0] ?? 'var(--color-neon)';
  const shared = colors.length > 1;
  return {
    className: cx('life-total font-display font-bold tabular-nums', shared && 'life-total--team'),
    style: {
      '--life-accent': accent,
      color: 'transparent',
      // Space Grotesk's tabular 1 has overlapping stem/foot outlines.
      // Its proportional glyph has a clean silhouette with no crossed stroke.
      fontVariantNumeric: 'lining-nums proportional-nums',
      WebkitTextStroke: 'max(2px, 0.02em) ' + accent,
      textShadow: '0 0 0.05em rgba(0,0,0,.8)',
      ...(shared ? {
        backgroundImage: 'linear-gradient(90deg, ' + colors.map(color => 'color-mix(in srgb, ' + color + ' 25%, transparent)').join(', ') + ')',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
      } : {}),
    } as CSSProperties,
  };
}

export function NeonLifeTotal({ value, colors, className }: {
  value: number; colors: readonly string[]; className?: string;
}) {
  const filterId = useId();
  const digitWidth = Math.max(1, String(value).length * 0.6);
  const appearance = neonLifeAppearance(colors);
  return <p className={cx(appearance.className, className)} style={appearance.style}>
    {value}
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
      <defs>
        <filter id={filterId} x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
          {/* Subtract an eroded glyph to isolate its inner edges, then soften and clip
              the haze inside the original glyph. Its center stays unlit. */}
          <feMorphology in="SourceAlpha" operator="erode" radius={`${0.02 / digitWidth} 0.025`} result="center" />
          <feComposite in="SourceAlpha" in2="center" operator="out" result="rim" />
          <feGaussianBlur in="rim" stdDeviation={`${0.03 / digitWidth} 0.035`} result="haze" />
          <feComposite in="haze" in2="SourceAlpha" operator="in" result="inside" />
          <feFlood floodColor="var(--life-accent)" />
          <feComposite in2="inside" operator="in" />
        </filter>
      </defs>
    </svg>
    <span aria-hidden="true" className="life-total__fog" data-value={value} style={{ filter: `url(#${filterId})` }} />
  </p>;
}
