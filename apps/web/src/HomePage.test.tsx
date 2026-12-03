/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import './i18n';
import { clearAccountSession } from './api';
import { FeedbackProvider } from './feedback/FeedbackContext';
import { HomePage } from './HomePage';

beforeEach(() => {
  clearAccountSession();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function openHome() {
  render(<MemoryRouter><FeedbackProvider><HomePage /></FeedbackProvider></MemoryRouter>);
}
function choose(role: 'tab' | 'button' | 'radio', name: string | RegExp) {
  fireEvent.click(screen.getByRole(role, { name }));
}

it('starts unselected and reveals local game choices one step at a time', () => {
  openHome();
  expect(screen.getAllByRole('tab')).toHaveLength(3);
  for (const tab of screen.getAllByRole('tab')) expect(tab).toHaveAttribute('aria-selected', 'false');
  expect(screen.queryByRole('button', { name: 'Classic' })).toBeNull();
  choose('tab', 'Quick game');
  expect(screen.getByRole('tab', { name: 'Constructed' })).toHaveAttribute('aria-selected', 'false');
  choose('tab', 'Constructed');
  expect(screen.getByRole('button', { name: 'Classic' })).toHaveAttribute('aria-pressed', 'false');
  expect(screen.queryByRole('radio', { name: 'Duel' })).toBeNull();
  choose('button', 'Classic');
  expect(screen.getByRole('radio', { name: 'Duel' })).not.toBeChecked();
  choose('radio', 'Multiplayer');
  expect(screen.queryByRole('button', { name: /Start (a|new) game/ })).toBeNull();
  choose('button', '4');
  expect(screen.getByRole('button', { name: /Start (a|new) game/ })).toBeVisible();
  choose('button', 'Commander');
  expect(screen.queryByRole('button', { name: '4' })).toBeNull();
  expect(screen.getByRole('radio', { name: 'Multiplayer' })).not.toBeChecked();
  choose('tab', 'Host event');
  expect(screen.queryByRole('button', { name: 'Classic' })).toBeNull();
  expect(screen.getByRole('tab', { name: 'Constructed' })).toHaveAttribute('aria-selected', 'false');
});

it('reveals event details only after choosing rules, mode and play style', () => {
  openHome();
  choose('tab', 'Host event');
  choose('tab', 'Constructed');
  choose('button', 'Classic');
  choose('radio', 'Duel');
  expect(screen.queryByLabelText('Event name')).toBeNull();
  choose('radio', /Rolling play/);
  expect(screen.getByLabelText('Event name')).toBeVisible();
  choose('tab', 'Limited');
  expect(screen.queryByLabelText('Event name')).toBeNull();
  expect(screen.getByRole('radio', { name: 'Sealed' })).not.toBeChecked();
  choose('radio', 'Sealed');
  expect(screen.getByLabelText('Event name')).toBeVisible();
});
