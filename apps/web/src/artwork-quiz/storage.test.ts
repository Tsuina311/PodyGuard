/** @vitest-environment jsdom */
import { afterEach, expect, it } from 'vitest';
import { removeStored, writeStored } from '../device-storage';
import { loadQuizProgress, QUIZ_STORAGE_KEY, saveQuizProgress } from './storage';

afterEach(() => removeStored(QUIZ_STORAGE_KEY));
it('persists personal best and lightweight question history across loads', () => {
  const progress = { personalBest: 1234, questions: { one: { encountered: 3, correct: 2, incorrect: 1, averageResponseTimeMs: 1300, lastEncounteredAt: 100 } } };
  saveQuizProgress(progress);
  expect(localStorage.getItem(QUIZ_STORAGE_KEY)).toContain('1234');
  expect(loadQuizProgress()).toEqual(progress);
});
it('recovers from corrupt storage and rejects invalid statistics', () => {
  writeStored(QUIZ_STORAGE_KEY, '{broken');
  expect(loadQuizProgress()).toEqual({ personalBest: null, questions: {} });
  writeStored(QUIZ_STORAGE_KEY, JSON.stringify({ personalBest: 'bad', questions: { one: { encountered: -2 } } }));
  expect(loadQuizProgress()).toEqual({ personalBest: null, questions: {} });
});
