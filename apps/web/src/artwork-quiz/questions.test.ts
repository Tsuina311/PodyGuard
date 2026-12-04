import { expect, it } from 'vitest';
import { QUIZ_QUESTIONS } from './questions';

it('ships the curated bank with fixed printing IDs, short prompts and review sources', () => {
  expect(QUIZ_QUESTIONS).toHaveLength(100);
  expect(new Set(QUIZ_QUESTIONS.map(q => q.id)).size).toBe(100);
  for (const question of QUIZ_QUESTIONS) {
    expect(question.affirmation.split(/\s+/).length).toBeLessThanOrEqual(4);
    expect(question.explanation.length).toBeGreaterThan(20);
    expect(new URL(question.sourceUrl).protocol).toBe('https:');
    expect(question.correctCard.scryfallId).not.toBe(question.incorrectCard.scryfallId);
    for (const card of [question.correctCard, question.incorrectCard]) {
      expect(card.scryfallId).toMatch(/^[a-f0-9-]{36}$/);
      expect(new URL(card.artUrl).host).toBe('cards.scryfall.io');
      expect(card.artUrl).toContain('/art_crop/');
      expect(card.artUrl).toContain(card.scryfallId);
      expect(card.cardImageUrl).toContain('/normal/');
    }
  }
});
