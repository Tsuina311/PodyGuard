import { drawQuestions, newQuestionHistory, type QuestionHistory } from './engine';
import { preloadRoundArtwork } from './images';
import { QUIZ_QUESTIONS } from './questions';
import { loadQuizProgress } from './storage';
import type { QuizQuestion } from './types';

export type PreparedQuiz = { history: QuestionHistory; questions: QuizQuestion[] };

/** Select once on the wake screen so the game uses exactly the artwork being downloaded. */
export function prepareQuiz(): PreparedQuiz {
  const history = newQuestionHistory();
  const questions = drawQuestions(QUIZ_QUESTIONS, history, loadQuizProgress());
  void preloadRoundArtwork(questions);
  return { history, questions };
}
