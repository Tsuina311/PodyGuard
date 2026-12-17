import { expect, it } from 'vitest';
import { readDeckScreen } from './mythic-recording';

it('reads deck totals once even when the header repeats', () => {
  const block = 'Winrate\n0%\n1 game\n0 - 1 - 0';
  expect(readDeckScreen(`Kibo, Uktabi Prince\n${block}\n${block}\nOn the Play\n0 games`)).toEqual({
    commander: 'Kibo, Uktabi Prince', format: 'commander', wins: 0, losses: 1, draws: 0,
  });
});

it('reads mobile result columns and keeps Duel Commander separate', () => {
  expect(readDeckScreen('Duel Commander\nEdgar Markov\nWinrate\n75%\n4 3 1\ngames wins losses')).toEqual({
    commander: 'Edgar Markov', format: 'duel-commander', wins: 3, losses: 1, draws: 0,
  });
});

it('skips profile statistics, partial frames, and inconsistent totals', () => {
  expect(readDeckScreen('PROFILE\n40 21 19\ngames wins losses\nBest Deck\nEdgar Markov')).toBeUndefined();
  expect(readDeckScreen('Kibo\nWinrate\n50%')).toBeUndefined();
  expect(readDeckScreen('Kibo\n7 games 4 wins 4 losses')).toBeUndefined();
});
