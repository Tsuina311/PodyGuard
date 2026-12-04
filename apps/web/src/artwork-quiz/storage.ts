import { readStored, writeStored } from '../device-storage';
import type { QuizProgress, QuestionStat } from './types';

export const QUIZ_STORAGE_KEY = 'podyguard.artwork-quiz.v1';
export function loadQuizProgress(): QuizProgress {
  const empty: QuizProgress = { personalBest: null, questions: {} };
  try {
    const value = JSON.parse(readStored(QUIZ_STORAGE_KEY) ?? 'null') as Partial<QuizProgress> | null;
    if (!value || typeof value !== 'object') return empty;
    const questions: Record<string, QuestionStat> = {};
    for (const [id, stat] of Object.entries(value.questions ?? {})) {
      if (stat && [stat.encountered, stat.correct, stat.incorrect, stat.averageResponseTimeMs, stat.lastEncounteredAt]
        .every(number => Number.isFinite(number) && number >= 0) && stat.encountered > 0) questions[id] = stat;
    }
    return { personalBest: typeof value.personalBest === 'number' && Number.isFinite(value.personalBest) ? value.personalBest : null, questions };
  } catch { return empty; }
}

export function saveQuizProgress(progress: QuizProgress) {
  writeStored(QUIZ_STORAGE_KEY, JSON.stringify(progress));
}
