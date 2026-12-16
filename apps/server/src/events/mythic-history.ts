import type { MythicGame } from '@podyguard/shared';
import type { EventStore, UpsertStoredGameRecordInput } from './event-store.js';
import { InvalidEventInputError } from './validation.js';

function validGame(game: MythicGame) {
  if (!game || typeof game.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(game.id)) return false;
  const duration = Date.parse(game.endedAt) - Date.parse(game.startedAt);
  return typeof game.startedAt === 'string' && typeof game.endedAt === 'string' &&
    duration >= 0 && duration <= 2147483647000 &&
    Array.isArray(game.seats) && game.seats.length >= 2 && game.seats.length <= 16 &&
    game.seats.every(seat => seat && typeof seat.mine === 'boolean' && typeof seat.won === 'boolean' &&
      [seat.name, seat.deck, seat.commander].every(field => typeof field === 'string' && field.length <= 150)) &&
    game.seats.filter(seat => seat.mine).length === 1;
}

export async function importMythicGames(store: EventStore, accountId: string, body: unknown) {
  const { games, confirm } = (body ?? {}) as { games?: MythicGame[]; confirm?: boolean };
  if (!Array.isArray(games) || games.length > 100 || !games.every(validGame)) {
    throw new InvalidEventInputError('Invalid Mythic Tools game history.');
  }
  const history = await store.listGameRecordsForIdentity({ userAccountIds: [accountId] });
  const seen = new Set(history.filter(row => row.source === 'MYTHIC_TOOLS').map(row => row.sourceId));
  const accepted: string[] = [];
  for (const game of games) {
    const sourceId = accountId + ':' + game.id;
    if (seen.has(sourceId)) continue;
    seen.add(sourceId);
    accepted.push(game.id);
    if (confirm !== true) continue;
    const startedAt = new Date(game.startedAt);
    const endedAt = new Date(game.endedAt);
    const hasWinner = game.seats.some(seat => seat.won);
    const record: UpsertStoredGameRecordInput = {
      source: 'MYTHIC_TOOLS', sourceType: 'MANUAL', sourceId, gameMode: 'commander',
      startedAt, endedAt, durationSeconds: Math.round((endedAt.getTime() - startedAt.getTime()) / 1000),
      participants: game.seats.map(seat => ({
        userAccountId: seat.mine ? accountId : null,
        displayNameSnapshot: seat.name,
        commanderNameSnapshot: seat.commander || null,
        deckNameSnapshot: seat.deck || null,
        resultType: seat.won ? 'WIN' : hasWinner ? 'LOSS' : 'COMPLETED_NO_WINNER',
      })),
    };
    await store.upsertGameRecord(record);
  }
  return { accepted };
}
