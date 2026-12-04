import { expect, it, vi } from 'vitest';
import { prepareQuiz } from './preparation';
import { preloadRoundArtwork } from './images';

vi.mock('./images', () => ({ preloadRoundArtwork: vi.fn().mockResolvedValue(undefined) }));
it('prepares and warms the exact ten questions later passed to the game', () => {
  const prepared = prepareQuiz();
  expect(prepared.questions).toHaveLength(10);
  expect(preloadRoundArtwork).toHaveBeenCalledWith(prepared.questions);
  expect(prepared.questions.every(question => prepared.history.seen.has(question.id))).toBe(true);
});
