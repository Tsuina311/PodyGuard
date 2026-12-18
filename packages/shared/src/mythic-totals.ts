export type MythicTotals = {
  commander: string;
  format: 'commander' | 'duel-commander';
  wins: number;
  losses: number;
  draws: number;
};

export function mythicKey(row: MythicTotals) {
  return row.format + ':' + row.commander.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function parseMythicStats(text: string) {
  // The deck header and Stats tab repeat the same totals. Play/draw splits
  // describe subsets of those games.
  const [overall] = text.split(/\bon the (?:play|draw)\b/i);
  const pattern = /\bwin\s*rate\s*\d+(?:[.,]\d+)?\s*%\s*(\d+)\s*games?\s*(\d+)\s*[-–—]\s*(\d+)\s*[-–—]\s*(\d+)\b/gi;
  const records = new Map<string, Pick<MythicTotals, 'wins' | 'losses' | 'draws'>>();
  for (const match of (overall ?? '').matchAll(pattern)) {
    const games = Number(match[1]);
    const wins = Number(match[2]);
    const losses = Number(match[3]);
    const draws = Number(match[4]);
    if (games !== wins + losses + draws || games < 1 || games > 1000000) {
      return { error: 'Check the game count and results, then copy the full deck summary again.' };
    }
    records.set([wins, losses, draws].join('-'), { wins, losses, draws });
  }
  if (records.size !== 1) return { error: 'Paste the Winrate, game count and results for one deck.' };
  return { totals: [...records.values()][0]! };
}

export function commanderFromDeckLine(text: string) {
  return /^\s*1\s+(.+?)\s+\([a-z0-9]+\)\s+\S+\s*$/i.exec(text)?.[1]?.trim();
}

export type PreviousResults = Pick<MythicTotals, 'wins' | 'losses' | 'draws'> & { gamesPlayed: number };

export function validPreviousResults(input: unknown): input is PreviousResults {
  if (!input || typeof input !== 'object') return false;
  const { gamesPlayed, wins, losses, draws } = input as PreviousResults;
  return [gamesPlayed, wins, losses, draws].every(value => Number.isSafeInteger(value) && value >= 0)
    && gamesPlayed > 0 && gamesPlayed <= 1000000 && gamesPlayed === wins + losses + draws;
}
