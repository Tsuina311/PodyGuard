import data from './questions.json';
import type { QuizQuestion } from './types';

// Generated at development time. Gameplay never requests card metadata.
export const QUIZ_QUESTIONS: readonly QuizQuestion[] = data as QuizQuestion[];
