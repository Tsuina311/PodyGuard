import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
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
  const totalRef = useRef<HTMLParagraphElement>(null);
  const [blurRadius, setBlurRadius] = useState(3.5);
  useLayoutEffect(() => {
    const total = totalRef.current;
    if (!total) return;
    const measure = () => {
      const fontSize = parseFloat(getComputedStyle(total).fontSize) || 100;
      setBlurRadius(fontSize * 0.035);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(total);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  const appearance = neonLifeAppearance(colors);
  return <p ref={totalRef} className={cx(appearance.className, className)} style={appearance.style}>
    {value}
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
      <defs>
        <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          {/* One pixel-based Gaussian radius gives every edge the same soft falloff.
              Inverting and clipping the blurred alpha keeps the haze inside the glyph. */}
          <feGaussianBlur in="SourceAlpha" stdDeviation={blurRadius} result="soft" />
          <feComponentTransfer in="soft" result="inverse">
            <feFuncA type="table" tableValues="1 0" />
          </feComponentTransfer>
          <feComposite in="inverse" in2="SourceAlpha" operator="in" result="inside" />
          <feComponentTransfer in="inside" result="haze">
            <feFuncA type="linear" slope="1.5" />
          </feComponentTransfer>
          <feFlood floodColor="var(--life-accent)" />
          <feComposite in2="haze" operator="in" />
        </filter>
      </defs>
    </svg>
    <span aria-hidden="true" className="life-total__fog" data-value={value} style={{ filter: `url(#${filterId})` }} />
  </p>;
}
