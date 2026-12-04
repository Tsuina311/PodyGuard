export type QuizCategory = 'creature-type' | 'plane' | 'lore' | 'mechanics' | 'history';

export type QuizCard = {
  name: string;
  scryfallId: string;
  artUrl: string;
  cardImageUrl: string;
  backImageUrl?: string;
  sourceUrl: string;
  artist: string;
};

export type QuizQuestion = {
  id: string;
  affirmation: string;
  category: QuizCategory;
  difficulty: 1 | 2 | 3 | 4 | 5;
  correctCard: QuizCard;
  incorrectCard: QuizCard;
  explanation: string;
  sourceUrl: string;
};

export type QuizAnswer = {
  questionId: string;
  selectedCardId: string;
  correct: boolean;
  responseTimeMs: number;
  scoreDelta: number;
};

export type QuestionStat = {
  encountered: number;
  correct: number;
  incorrect: number;
  averageResponseTimeMs: number;
  lastEncounteredAt: number;
};

export type QuizProgress = {
  personalBest: number | null;
  questions: Record<string, QuestionStat>;
};
