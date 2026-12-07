import { expect, it } from 'vitest';
import { neonLifeAppearance } from './NeonLifeTotal';

it('draws an unfilled outline and glow using the seat color', () => {
  const { className, style } = neonLifeAppearance(['#22d3ee']);
  expect(className).toContain('font-display font-bold tabular-nums');
  expect(style.color).toBe('transparent');
  expect(style.WebkitTextStroke).toBe('max(2px, 0.02em) #22d3ee');
  expect(style.fontVariantNumeric).toBe('lining-nums proportional-nums');
  expect(style.textShadow).toMatch(/^0 0 0.035em color-mix/);
  expect(style.textShadow).toContain('#22d3ee 90%');
  expect(style.textShadow).toMatch(/rgba\(0,0,0,.8\)$/);
  expect(style.textShadow).toContain('#22d3ee 75%');
  expect(style.textShadow).toContain('#22d3ee 35%');
  expect(style.textShadow).toContain('rgba(0,0,0,.8)');
  expect(style.backgroundImage).toBeUndefined();
});

it('keeps a faint team gradient while outlining in the first teammate color', () => {
  const { style } = neonLifeAppearance(['#ff7948', '#22d3ee']);
  expect(style.WebkitTextStroke).toContain('#ff7948');
  expect(style.textShadow).not.toContain('#22d3ee');
  expect(style.backgroundImage).toContain('#ff7948 25%');
  expect(style.backgroundImage).toContain('#22d3ee 25%');
  expect(style.backgroundClip).toBe('text');
  expect(style.WebkitBackgroundClip).toBe('text');
});

it('uses the theme neon accent when no seat palette is available', () => {
  const { style } = neonLifeAppearance([]);
  expect(style.color).toBe('transparent');
  expect(style.WebkitTextStroke).toContain('var(--color-neon)');
  expect(style.backgroundImage).toBeUndefined();
});
