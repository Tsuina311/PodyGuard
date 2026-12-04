/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import '../i18n';
import { removeStored } from '../device-storage';
import ArtworkQuiz, { ArtworkQuestion } from './ArtworkQuiz';
import { loadArtwork, preloadRoundArtwork } from './images';
import { QUIZ_QUESTIONS } from './questions';
import { QUIZ_RULES } from './engine';
import { loadQuizProgress, QUIZ_STORAGE_KEY } from './storage';

vi.mock('./images', () => ({ loadArtwork: vi.fn().mockResolvedValue(undefined), preloadRoundArtwork: vi.fn().mockResolvedValue(undefined) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => window.setTimeout(() => cb(performance.now()), 16));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id));
  vi.mocked(loadArtwork).mockResolvedValue(undefined);
  vi.mocked(preloadRoundArtwork).mockClear();
  vi.spyOn(performance, 'now').mockImplementation(() => Date.now());
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  cleanup(); removeStored(QUIZ_STORAGE_KEY);
  vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks();
});

async function showArt() {
  await act(async () => { await Promise.resolve(); });
  const buttons = screen.getAllByRole('button', { name: /^Artwork [12]$/ });
  for (const button of buttons) fireEvent.load(button.querySelector('img')!);
  await act(async () => { await vi.advanceTimersByTimeAsync(40); });
  return buttons;
}

it('starts the response clock only after both artworks load and become visible; locks double answers', async () => {
  let resolve!: () => void;
  vi.mocked(loadArtwork).mockReturnValue(new Promise<void>(done => { resolve = done; }));
  const onAnswer = vi.fn();
  render(<ArtworkQuestion question={QUIZ_QUESTIONS[0]!} selected={null} onAnswer={onAnswer} onFailure={vi.fn()} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
  fireEvent.keyDown(window, { key: '1' });
  expect(onAnswer).not.toHaveBeenCalled();
  await act(async () => resolve());
  const buttons = await showArt();
  await act(async () => { await vi.advanceTimersByTimeAsync(500); });
  fireEvent.click(buttons[0]!);
  fireEvent.click(buttons[1]!);
  fireEvent.keyDown(window, { key: '2' });
  expect(onAnswer).toHaveBeenCalledTimes(1);
  expect(onAnswer.mock.calls[0]![1]).toBeGreaterThanOrEqual(500);
  expect(onAnswer.mock.calls[0]![1]).toBeLessThan(600);
  expect(screen.queryByText(QUIZ_QUESTIONS[0]!.correctCard.name)).toBeNull();
});

it.each(['ArrowLeft', 'ArrowRight', '1', '2'])('supports keyboard answer %s', async key => {
  const onAnswer = vi.fn();
  render(<ArtworkQuestion question={QUIZ_QUESTIONS[0]!} selected={null} onAnswer={onAnswer} onFailure={vi.fn()} />);
  await showArt();
  fireEvent.keyDown(window, { key });
  expect(onAnswer).toHaveBeenCalledTimes(1);
  expect(onAnswer.mock.calls[0]![0]).toBe(['ArrowLeft', '1'].includes(key) ? QUIZ_QUESTIONS[0]!.correctCard : QUIZ_QUESTIONS[0]!.incorrectCard);
});

it('skips a failed pair without recording an answer or changing the score', async () => {
  const onFailure = vi.fn();
  vi.mocked(loadArtwork).mockRejectedValue(new Error('offline'));
  render(<ArtworkQuestion question={QUIZ_QUESTIONS[0]!} selected={null} onAnswer={vi.fn()} onFailure={onFailure} />);
  await act(async () => { await Promise.resolve(); });
  expect(onFailure).toHaveBeenCalledTimes(1);
});

it('completes after ten valid clicks, reviews only mistakes and carries score into the next round', async () => {
  render(<ArtworkQuiz />);
  const nextRoundArt = vi.mocked(preloadRoundArtwork).mock.calls[1]![0];
  for (let index = 0; index < 10; index++) {
    const buttons = await showArt();
    fireEvent.click(buttons[index === 3 || index === 6 ? 1 : 0]!);
    await act(async () => { await vi.advanceTimersByTimeAsync(QUIZ_RULES.feedbackMs); });
    if (index < 9) expect(screen.queryByRole('region', { name: 'Round summary' })).toBeNull();
  }
  const summary = screen.getByRole('region', { name: 'Round summary' });
  expect(within(summary).getByText('8/10')).toBeInTheDocument();
  expect(within(summary).queryByRole('article')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Learn from this round', exact: true }));
  expect(screen.queryByRole('region', { name: 'Round summary' })).toBeNull();
  expect(within(summary).getAllByRole('article')).toHaveLength(1);
  expect(within(summary).getByText('Your selection')).toBeInTheDocument();
  expect(screen.getByText('Mistake 1 of 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Previous', exact: true })).toBeEnabled();
  const firstReview = within(summary).getByRole('article').textContent;
  fireEvent.click(screen.getByRole('button', { name: 'Next', exact: true }));
  expect(screen.getByText('Mistake 2 of 2')).toBeInTheDocument();
  expect(within(summary).getAllByRole('article')).toHaveLength(1);
  expect(within(summary).getByRole('article').textContent).not.toBe(firstReview);
  expect(screen.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Previous', exact: true }));
  expect(within(summary).getByRole('article').textContent).toBe(firstReview);
  const previousBest = loadQuizProgress().personalBest;
  expect(previousBest).toBeGreaterThan(700);
  fireEvent.click(screen.getByRole('button', { name: 'Start next round' }));
  expect(screen.queryByRole('region', { name: 'Round summary' })).toBeNull();
  expect(screen.getByText('Round 2', { exact: false })).toBeInTheDocument();
  expect(loadQuizProgress().personalBest).toBe(previousBest);
  const nextButtons = await showArt();
  expect(nextButtons[0]!.querySelector('img')).toHaveAttribute('src', nextRoundArt[0]!.correctCard.artUrl);
});
