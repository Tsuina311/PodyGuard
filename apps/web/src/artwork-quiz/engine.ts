import type { QuizAnswer, QuizCard, QuizCategory, QuizProgress, QuizQuestion } from './types';

export const QUIZ_RULES = {
  questionsPerRound: 10,
  correctPoints: 100,
  incorrectPoints: -150,
  maximumSpeedBonus: 50,
  speedBonusWindowMs: 5000,
  feedbackMs: 500,
} as const;

export function scoreAnswer(correct: boolean, responseTimeMs: number): number {
  if (!correct) return QUIZ_RULES.incorrectPoints;
  const fraction = Math.max(0, 1 - Math.max(0, responseTimeMs) / QUIZ_RULES.speedBonusWindowMs);
  return QUIZ_RULES.correctPoints + Math.round(QUIZ_RULES.maximumSpeedBonus * fraction);
}

export function answerPositions(question: QuizQuestion, random = Math.random): [QuizCard, QuizCard] {
  return random() < 0.5
    ? [question.correctCard, question.incorrectCard]
    : [question.incorrectCard, question.correctCard];
}

export function answerStats(answers: readonly QuizAnswer[]) {
  let streak = 0;
  let bestStreak = 0;
  for (const answer of answers) {
    streak = answer.correct ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
  }
  const correct = answers.filter(answer => answer.correct).length;
  return {
    correct, incorrect: answers.length - correct, streak, bestStreak,
    score: answers.reduce((sum, answer) => sum + answer.scoreDelta, 0),
    accuracy: answers.length ? Math.round(correct / answers.length * 100) : 0,
    averageResponseTimeMs: answers.length
      ? answers.reduce((sum, answer) => sum + answer.responseTimeMs, 0) / answers.length : 0,
  };
}

export function mistakes(answers: readonly QuizAnswer[]) {
  return answers.filter(answer => !answer.correct);
}

export function recordAnswer(progress: QuizProgress, answer: QuizAnswer, cumulativeScore: number, now = Date.now()): QuizProgress {
  const previous = progress.questions[answer.questionId];
  const encountered = (previous?.encountered ?? 0) + 1;
  return {
    personalBest: progress.personalBest === null ? cumulativeScore : Math.max(progress.personalBest, cumulativeScore),
    questions: {
      ...progress.questions,
      [answer.questionId]: {
        encountered,
        correct: (previous?.correct ?? 0) + Number(answer.correct),
        incorrect: (previous?.incorrect ?? 0) + Number(!answer.correct),
        averageResponseTimeMs: ((previous?.averageResponseTimeMs ?? 0) * (encountered - 1) + answer.responseTimeMs) / encountered,
        lastEncounteredAt: now,
      },
    },
  };
}

function pairKey(question: QuizQuestion) {
  return [question.correctCard.name, question.incorrectCard.name].sort().join('|');
}

// Links character versions such as Jace Beleren and Jace, Architect of Thought.
function subject(name: string) { return name.split(/[ ,]/)[0]!.toLowerCase(); }

/** Held for this play session; storage history influences future sessions only. */
export type QuestionHistory = { seen: Set<string>; failed: Set<string>; lastCards: Set<string> };
export function newQuestionHistory(): QuestionHistory {
  return { seen: new Set(), failed: new Set(), lastCards: new Set() };
}

const distribution: QuizCategory[] = [
  'creature-type', 'creature-type', 'plane', 'plane', 'plane',
  'lore', 'lore', 'mechanics', 'mechanics', 'history',
];

/** Mutates only the session's draw history, never the question bank or persisted statistics. */
export function drawQuestions(bank: readonly QuizQuestion[], history: QuestionHistory, progress: QuizProgress,
  count: number = QUIZ_RULES.questionsPerRound, random = Math.random, now = Date.now(), excluded: readonly string[] = []): QuizQuestion[] {
  const categories = [...distribution];
  for (let i = categories.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [categories[i], categories[j]] = [categories[j]!, categories[i]!];
  }
  const selected: QuizQuestion[] = [];
  const blocked = new Set(excluded);
  for (let i = 0; i < count; i++) {
    const available = () => bank.filter(q => !history.failed.has(q.id) && !blocked.has(q.id));
    let remaining = available().filter(q => !history.seen.has(q.id));
    if (!remaining.length) {
      history.seen.clear(); // A new cycle only after exhausting the usable bank.
      remaining = available();
    }
    if (!remaining.length) break;
    const desired = remaining.filter(q => q.category === categories[i % categories.length]);
    if (desired.length) remaining = desired;
    const freshCards = remaining.filter(q => !history.lastCards.has(subject(q.correctCard.name)) && !history.lastCards.has(subject(q.incorrectCard.name)));
    if (freshCards.length) remaining = freshCards;
    // A missed question becomes more likely as its review ages. Randomness is always retained.
    const weights = remaining.map(q => {
      const stat = progress.questions[q.id];
      if (!stat) return 2;
      const ageDays = Math.max(0, now - stat.lastEncounteredAt) / 86_400_000;
      return 1 + Math.min(3, ageDays / 7) + Math.min(2, stat.incorrect / Math.max(1, stat.encountered) * Math.min(1, ageDays));
    });
    let ticket = random() * weights.reduce((sum, weight) => sum + weight, 0);
    let chosen = remaining[remaining.length - 1]!;
    for (let n = 0; n < remaining.length; n++) {
      ticket -= weights[n]!;
      if (ticket <= 0) { chosen = remaining[n]!; break; }
    }
    selected.push(chosen);
    const equivalent = bank.filter(q => pairKey(q) === pairKey(chosen));
    for (const q of equivalent) { history.seen.add(q.id); blocked.add(q.id); }
    history.lastCards = new Set([subject(chosen.correctCard.name), subject(chosen.incorrectCard.name)]);
  }
  return selected;
}
