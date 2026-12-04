/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import '../i18n';
import { ServerWakeScreen } from './ServerWakeScreen';

vi.mock('../artwork-quiz/preparation', () => ({ prepareQuiz: () => ({ questions: [], history: { seen: new Set(), failed: new Set(), lastCards: new Set() } }) }));
vi.mock('../artwork-quiz/ArtworkQuiz', () => ({ default: ({ onRoundCompleteChange }: { onRoundCompleteChange: (complete: boolean) => void }) => <div data-testid="quiz-session">
  Current round
  <button onClick={() => onRoundCompleteChange(true)}>Finish round</button>
  <button onClick={() => onRoundCompleteChange(false)}>Next round</button>
</div> }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('preserves the current loading screen and launches the optional game from its button', async () => {
  const onGameOpen = vi.fn();
  render(<MemoryRouter><ServerWakeScreen onGameOpen={onGameOpen} /></MemoryRouter>);
  expect(screen.queryByTestId('quiz-session')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Play artwork challenge' }));
  expect(onGameOpen).toHaveBeenCalledWith(true);
  expect(await screen.findByTestId('quiz-session')).toBeInTheDocument();
});

it('reveals Enter application without replacing an active game when health becomes ready', async () => {
  const lock = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('screen', { orientation: { lock, unlock: vi.fn() } });
  const onEnter = vi.fn();
  const { rerender } = render(<MemoryRouter><ServerWakeScreen initiallyPlaying serverReady={false} onEnter={onEnter} /></MemoryRouter>);
  const game = await screen.findByTestId('quiz-session');
  expect(screen.queryByRole('button', { name: 'Enter application' })).toBeNull();
  rerender(<MemoryRouter><ServerWakeScreen initiallyPlaying serverReady onEnter={onEnter} /></MemoryRouter>);
  expect(screen.getByTestId('quiz-session')).toBe(game);
  expect(screen.getByText('Application ready')).toBeInTheDocument();
  expect(onEnter).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Enter application' }));
  expect(onEnter).toHaveBeenCalledTimes(1);
  expect(lock).toHaveBeenCalledWith('portrait');
  expect(screen.queryByTestId('quiz-session')).toBeNull();
  expect(document.querySelector('.artwork-quiz-screen')).toBeNull();
});

it('shows a disabled entry button after ten questions, then enables it when the application is ready', async () => {
  const onEnter = vi.fn();
  const { rerender } = render(<MemoryRouter><ServerWakeScreen initiallyPlaying serverReady={false} onEnter={onEnter} /></MemoryRouter>);
  await screen.findByTestId('quiz-session');
  fireEvent.click(screen.getByRole('button', { name: 'Finish round' }));
  const enter = screen.getByRole('button', { name: 'Enter application' });
  expect(enter).toBeDisabled();
  fireEvent.click(enter);
  expect(onEnter).not.toHaveBeenCalled();
  rerender(<MemoryRouter><ServerWakeScreen initiallyPlaying serverReady onEnter={onEnter} /></MemoryRouter>);
  expect(enter).toBeEnabled();
  fireEvent.click(enter);
  expect(onEnter).toHaveBeenCalledTimes(1);
});
