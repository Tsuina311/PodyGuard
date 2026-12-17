import { describe, expect, it } from 'vitest';
import { commanderFromDeckLine, mythicKey, parseMythicStats } from './mythic-totals';

describe('Mythic Tools deck statistics', () => {
  it('counts the repeated header once and ignores play splits', () => {
    const header = 'Winrate\n0%\n1 game\n0\n-\n1\n-\n0';
    const paste = [header, 'Mana RMana G\nCards\nStats\nCombos\nPlaytest', header,
      'On the Play\n--\n0 games\n0 - 0 - 0'].join('\n');
    expect(parseMythicStats(paste).totals).toEqual({ wins: 0, losses: 1, draws: 0 });
  });

  it('accepts draws and rejects conflicting or incomplete records', () => {
    expect(parseMythicStats('Winrate 50% 4 games 2–1–1').totals).toEqual({ wins: 2, losses: 1, draws: 1 });
    expect(parseMythicStats('Winrate 50% 4 games 2-1-0').error).toBeTruthy();
    expect(parseMythicStats('Winrate 0% 1 game 0-1-0 Winrate 100% 1 game 1-0-0').error).toBeTruthy();
  });

  it('uses the single exported card name and separates formats', () => {
    const commander = commanderFromDeckLine('1 Kibo, Uktabi Prince (J22) 40');
    expect(commander).toBe('Kibo, Uktabi Prince');
    const row = { commander: commander!, wins: 0, losses: 1, draws: 0 };
    expect(mythicKey({ ...row, format: 'commander' })).not.toBe(mythicKey({ ...row, format: 'duel-commander' }));
  });
});
