import { describe, expect, it } from 'vitest';
import { answerPositions, answerStats, drawQuestions, mistakes, newQuestionHistory, recordAnswer, scoreAnswer } from './engine';
import { QUIZ_QUESTIONS } from './questions';
import type { QuizAnswer, QuizProgress } from './types';

const empty: QuizProgress = { personalBest: null, questions: {} };
const answer = (correct: boolean, responseTimeMs = 1000): QuizAnswer => ({
  questionId: 'creature-type-01', selectedCardId: 'card', correct, responseTimeMs,
  scoreDelta: scoreAnswer(correct, responseTimeMs),
});

describe('artwork scoring', () => {
  it.each([[0, 150], [500, 145], [1000, 140], [2000, 130], [3000, 120], [4000, 110], [5000, 100], [20_000, 100]])(
    'awards the linear speed bonus at %ims', (elapsed, points) => expect(scoreAnswer(true, elapsed)).toBe(points),
  );
  it('penalizes guesses without a speed bonus and permits a negative score', () => {
    expect(scoreAnswer(false, 0)).toBe(-150);
    expect(scoreAnswer(false, 10_000)).toBe(-150);
    expect(answerStats([answer(false), answer(false), answer(true)]).score).toBe(-160);
  });
  it('keeps cumulative statistics and reviews only mistakes across rounds', () => {
    const first = Array.from({ length: 10 }, (_, index) => answer(index !== 5));
    const next = [...first, answer(true), answer(true)];
    expect(answerStats(first)).toMatchObject({ correct: 9, incorrect: 1, accuracy: 90, averageResponseTimeMs: 1000, bestStreak: 5 });
    expect(answerStats(next)).toMatchObject({ streak: 6, bestStreak: 6, score: 1390 });
    expect(mistakes(first)).toEqual([first[5]]);
    expect(mistakes([answer(true)])).toEqual([]);
  });
});

describe('question selection', () => {
  it('randomizes the correct artwork position', () => {
    const question = QUIZ_QUESTIONS[0]!;
    expect(answerPositions(question, () => 0)[0]).toBe(question.correctCard);
    expect(answerPositions(question, () => 0.99)[1]).toBe(question.correctCard);
  });
  it('draws balanced rounds and avoids inverse versions of an already seen pair', () => {
    const history = newQuestionHistory();
    const seenPairs = new Set<string>();
    for (let round = 0; round < 8; round++) {
      const questions = drawQuestions(QUIZ_QUESTIONS, history, empty);
      expect(questions).toHaveLength(10);
      if (round === 0) {
        const categories = questions.reduce<Record<string, number>>((acc, q) => ({ ...acc, [q.category]: (acc[q.category] ?? 0) + 1 }), {});
        expect(categories).toEqual({ 'creature-type': 2, plane: 3, lore: 2, mechanics: 2, history: 1 });
      }
      for (const q of questions) {
        const pair = [q.correctCard.name, q.incorrectCard.name].sort().join('|');
        expect(seenPairs.has(pair)).toBe(false);
        seenPairs.add(pair);
      }
    }
  });
  it('skips failed images and starts a fresh cycle only after usable questions run out', () => {
    const bank = QUIZ_QUESTIONS.slice(0, 3);
    const history = newQuestionHistory();
    history.failed.add(bank[0]!.id);
    const first = drawQuestions(bank, history, empty, 2);
    expect(new Set(first.map(q => q.id)).size).toBe(2);
    expect(first.some(q => q.id === bank[0]!.id)).toBe(false);
    expect(drawQuestions(bank, history, empty, 1)).toHaveLength(1);
  });
  it('stores running response averages, mistakes and personal best including negative totals', () => {
    const first = recordAnswer(empty, answer(false, 2000), -150, 100);
    const next = recordAnswer(first, answer(true, 1000), -10, 200);
    expect(next.personalBest).toBe(-10);
    expect(next.questions['creature-type-01']).toEqual({ encountered: 2, correct: 1, incorrect: 1, averageResponseTimeMs: 1500, lastEncounteredAt: 200 });
    expect(recordAnswer(next, answer(false), -160).personalBest).toBe(-10);
  });
});
