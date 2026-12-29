/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import './i18n';
import { clearAccountSession } from './api';
import { FeedbackProvider } from './feedback/FeedbackContext';
import { HomePage } from './HomePage';
import { readCreation, forgetCreation } from './event-creation';
import { ServerReady } from './server-ready';
import { clearEventSetupDraft, loadEventSetupDraft } from './event-setup-draft';

beforeEach(() => {
  clearEventSetupDraft();
  clearAccountSession();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

it('keeps event setup editable before connection and restores it without the PIN', () => {
  const home = (ready: boolean) => (
    <MemoryRouter><FeedbackProvider><ServerReady.Provider value={ready}>
      <HomePage />
    </ServerReady.Provider></FeedbackProvider></MemoryRouter>
  );
  const first = render(home(false));
  choose('tab', 'Host event');
  choose('tab', 'Constructed');
  choose('button', 'Classic');
  choose('radio', 'Duel');
  choose('radio', /Rolling play/);
  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Friday duel' } });
  fireEvent.change(screen.getByLabelText(/Host PIN/), { target: { value: '7391' } });
  expect(screen.getByRole('button', { name: 'Create when connected' })).toBeEnabled();
  expect(loadEventSetupDraft()).toMatchObject({ name: 'Friday duel', hostBaseMode: 'duel' });
  expect(loadEventSetupDraft()).not.toHaveProperty('hostPin');
  expect(loadEventSetupDraft('another-account')).toBeNull();
  first.unmount();
  const second = render(home(false));
  choose('tab', 'Host event');
  choose('button', 'Resume setup');
  expect(screen.getByLabelText(/Host PIN/)).toHaveValue('');
  second.rerender(home(true));
  expect(screen.getByLabelText('Event name')).toHaveValue('Friday duel');
  expect(screen.getByRole('button', { name: 'Create event' })).toBeEnabled();
});

it('requires confirmation before queueing and asks for the PIN again on reload', () => {
  const view = <MemoryRouter><FeedbackProvider><ServerReady.Provider value={false}>
    <HomePage />
  </ServerReady.Provider></FeedbackProvider></MemoryRouter>;
  const first = render(view);
  choose('tab', 'Host event');
  choose('tab', 'Limited');
  choose('radio', 'Sealed');
  fireEvent.change(screen.getByLabelText(/Host PIN/), { target: { value: '730916' } });
  expect(readCreation()).toBeNull();
  choose('button', 'Create when connected');
  const pending = readCreation();
  expect(pending?.key).toBe(loadEventSetupDraft()?.creationKey);
  expect(pending).not.toHaveProperty('hostPin');
  expect(pending?.options).not.toHaveProperty('accountToken');
  first.unmount();
  render(view);
  expect(screen.getByLabelText(/Host PIN/)).toHaveValue('');
  expect(readCreation()?.key).toBe(pending?.key);
  forgetCreation(undefined, pending!.key);
});

it('allows a saved Limited setup to be discarded without starting an event', () => {
  openHome();
  choose('tab', 'Host event');
  choose('tab', 'Limited');
  choose('radio', 'Sealed');
  expect(loadEventSetupDraft()?.formatTab).toBe('limited');
  cleanup();
  openHome();
  choose('tab', 'Host event');
  choose('button', 'Discard');
  expect(loadEventSetupDraft()).toBeNull();
  expect(screen.getByRole('tab', { name: 'Limited' })).toBeEnabled();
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
