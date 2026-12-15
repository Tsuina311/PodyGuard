/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import './i18n';
import { CommanderBracketPicker } from './CommanderBracketPicker';

afterEach(cleanup);

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

it('recommends Optimized for mass land denial and applies only after confirmation', () => {
  const onChange = vi.fn();
  render(<CommanderBracketPicker poolId="b3" onChange={onChange} />);

  click(/take the bracket questionnaire/i);
  click(/exhibit a theme/i);
  click('Turn 9 or later');
  click('None');
  click('No');
  click('Yes');
  click(/no extra-turn cards/i);

  expect(screen.getByText('Suggested bracket: Bracket 4 · Optimized')).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
  click('Use Bracket 4');
  expect(onChange).toHaveBeenCalledExactlyOnceWith('b4');
});

it('supports cEDH and lets players revise or cancel a recommendation', () => {
  const onChange = vi.fn();
  render(<CommanderBracketPicker poolId="b3" onChange={onChange} />);

  click(/take the bracket questionnaire/i);
  click(/play a tuned/i);
  click('Back');
  click('Compete in the cEDH metagame');
  click('Turn 5 or earlier');
  click('4 or more');
  click(/come together in the early game/i);
  click('No');
  click(/runs many/i);

  expect(screen.getByText('Suggested bracket: Bracket 5 · cEDH')).toBeTruthy();
  click('Cancel');
  expect(screen.queryByText(/suggested bracket/i)).toBeNull();
  expect(screen.getByRole('button', { name: 'B3' }).getAttribute('aria-pressed')).toBe('true');
  expect(onChange).not.toHaveBeenCalled();

  click('B5');
  expect(onChange).toHaveBeenCalledExactlyOnceWith('b5');
});
