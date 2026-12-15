/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import './i18n';
import { gameChangerBracket } from './commander-game-changers';
import { CommanderBracketPicker } from './CommanderBracketPicker';

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({
    data: [{ name: 'Chrome Mox', image_uris: { small: 'https://cards.scryfall.io/chrome-mox.jpg' } }],
  })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

it('counts illustrated Permanent Fast Mana cards and requires confirmation to apply the result', async () => {
  const onChange = vi.fn();
  render(<CommanderBracketPicker poolId="b3" onChange={onChange} />);

  click(/take the bracket questionnaire/i);
  click(/exhibit a theme/i);
  click('Turn 9 or later');
  const chromeMox = screen.getByRole('button', { name: 'Chrome Mox' });
  await within(chromeMox).findByAltText('');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Chrome' } });
  expect(screen.queryByRole('button', { name: 'Mox Diamond' })).toBeNull();
  fireEvent.click(chromeMox);
  expect(screen.getByText('1 selected · 1 Permanent Fast Mana')).toBeTruthy();
  click('Continue');
  click('No');
  click('No');
  click('No');

  expect(screen.getByText('Suggested bracket: Bracket 4 · High-Power')).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
  click('Use Bracket 4');
  expect(onChange).toHaveBeenCalledExactlyOnceWith('b4');
});

it('recommends Unlimited for mass land denial and lets players cancel', () => {
  const onChange = vi.fn();
  render(<CommanderBracketPicker poolId="b3" onChange={onChange} />);

  click(/take the bracket questionnaire/i);
  click(/play a tuned/i);
  click('Back');
  click(/exhibit a theme/i);
  click('Turn 9 or later');
  click('Continue');
  click('No');
  click('Yes');
  click('No');

  expect(screen.getByText('Suggested bracket: Bracket 5 · Unlimited')).toBeTruthy();
  click('Cancel');
  expect(screen.queryByText(/suggested bracket/i)).toBeNull();
  expect(screen.getByRole('button', { name: 'B3' }).getAttribute('aria-pressed')).toBe('true');
  expect(onChange).not.toHaveBeenCalled();
});

it('raises the floor to Unlimited above six Game Changers or three Permanent Fast Mana cards', () => {
  const disruption = ['Aura Shards', 'Cyclonic Rift', 'Farewell', 'Force of Will', 'Humility', 'Notion Thief'];
  const fastMana = ['Ancient Tomb', 'Chrome Mox', "Gaea's Cradle"];
  expect(gameChangerBracket(new Set(disruption.slice(0, 3)))).toBe(3);
  expect(gameChangerBracket(new Set(disruption))).toBe(4);
  expect(gameChangerBracket(new Set([...disruption, 'Opposition Agent']))).toBe(5);
  expect(gameChangerBracket(new Set(fastMana))).toBe(4);
  expect(gameChangerBracket(new Set([...fastMana, 'Mox Opal']))).toBe(5);
});
