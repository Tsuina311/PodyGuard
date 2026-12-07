import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  MATCH_DIAL_Z,
  SEAT_SPOTLIGHT_Z,
  boardGridStackClass,
  commanderDamageChipPaddingClass,
  lifeTapGlyph,
  matchDialStackClass,
  matchMenuBodyClass,
  seatSpotlightClass,
  tabletCounterBadgeClass,
  tabletDialClass,
  tabletLifeGlyphClass,
  tabletMenuButtonClass,
  tabletMenuButtonLargeClass,
  tabletMenuGridClass,
  tabletMenuStackButtonClass,
} from './tracker-layout';

const trackerSource = readFileSync(
  new URL('./TrackerView.tsx', import.meta.url),
  'utf8',
);

describe('life tracker stacking', () => {
  it('keeps the center clock above a highlighted seat', () => {
    expect(MATCH_DIAL_Z).toBeGreaterThan(SEAT_SPOTLIGHT_Z);
    expect(matchDialStackClass()).toContain('z-30');
    expect(matchDialStackClass()).toContain('absolute');
    expect(boardGridStackClass()).toContain('z-0');
    expect(seatSpotlightClass()).toContain('z-20');
    expect(trackerSource).toContain('matchDialStackClass()');
    expect(trackerSource).toContain('boardGridStackClass()');
  });
});

describe('commander damage chip', () => {
  it('keeps vertical padding on the chip hit target', () => {
    expect(commanderDamageChipPaddingClass()).toContain('py-2');
    expect(commanderDamageChipPaddingClass()).toContain('tablet:py-3');
    expect(commanderDamageChipPaddingClass()).not.toMatch(/\bpy-1\b/);
    expect(trackerSource).toContain('commanderDamageChipPaddingClass()');
  });
});

describe('life tap', () => {
  it('draws a plain plus or minus and never a flower image', () => {
    expect(lifeTapGlyph(1)).toBe('+');
    expect(lifeTapGlyph(-1)).toBe('-');
    expect(lifeTapGlyph(1)).not.toMatch(/flower|img|http/i);
    expect(trackerSource).toContain('lifeTapGlyph(');
    expect(trackerSource).not.toContain('life-flowers');
  });
});

describe('match menu time', () => {
  it('pins the clock with the TIME title instead of centering it in the pane', () => {
    expect(matchMenuBodyClass('start', false)).toBe('justify-start');
    expect(matchMenuBodyClass('center', false)).toBe('justify-center');
    expect(trackerSource).toContain('align="start"');
    expect(trackerSource).toContain('matchMenuBodyClass(');
  });
});

describe('tablet controls', () => {
  it('grows menu buttons only when both sides of the screen are tablet-sized', () => {
    const styles = readFileSync(
      new URL('../styles.css', import.meta.url),
      'utf8',
    );
    expect(styles).toContain(
      '@media (min-width: 700px) and (min-height: 700px)',
    );
    expect(tabletMenuButtonClass()).toContain('tablet:min-h-16');
    expect(tabletMenuButtonClass().startsWith('tablet:')).toBe(true);
    expect(tabletMenuGridClass()).toContain('tablet:[&_button]:h-full');
    expect(tabletMenuStackButtonClass()).toContain('tablet:flex-1');
    expect(tabletMenuButtonLargeClass()).toContain('tablet:min-h-20');
    expect(tabletDialClass()).toBe('tablet:size-32');
    expect(trackerSource).toContain('h-9');
    expect(trackerSource).toContain('tabletMenuButtonClass()');
    expect(trackerSource).toContain('tabletMenuGridClass()');
    expect(trackerSource).toContain('tabletDialClass()');
    expect(tabletLifeGlyphClass()).toBe('tablet:text-5xl');
    expect(tabletCounterBadgeClass()).toContain('tablet:text-sm');
    expect(trackerSource).toContain('size-9');
    expect(trackerSource).toContain('text-2xl');
    expect(trackerSource).toContain('tabletLifeGlyphClass()');
  });
});

describe('player card controls', () => {
  it('uses the card face for sizing and keeps counter and action controls on separate sides', () => {
    const styles = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    const card = readFileSync(new URL('./PlayerCard.tsx', import.meta.url), 'utf8');
    expect(styles).toContain('container: player-card / size');
    expect(styles).toContain('clamp(2.75rem, min(calc((100cqh - 1.5rem) / 4), 24cqw), 4.5rem)');
    expect(styles).toContain('grid-template-columns: var(--seat-control-size)');
    expect(styles).toContain('prefers-reduced-motion: reduce');
    expect(card).toContain('player-card__controls--left');
    expect(card).toContain('player-card__controls--right');
  });
});
