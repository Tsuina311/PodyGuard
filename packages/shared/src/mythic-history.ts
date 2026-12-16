function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

function id(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
    ? String(value)
    : typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value) ? value : '';
}

function label(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 150) : '';
}

function playerKey(value: unknown) {
  const player = object(value);
  const account = id(player.id) || id(value);
  if (account) return account;
  const guest = id(player.managed_player_id);
  return guest ? 'guest:' + guest : '';
}

function parseGame(row: unknown, owner: string) {
  const game = object(object(row).game ?? row);
  const gameId = id(game.id);
  const start = Date.parse(label(game.started_at));
  const end = Date.parse(label(game.ended_at));
  if (!gameId || !Number.isFinite(start) || !Number.isFinite(end) || end < start ||
      end - start > 2147483647000 || String(game.formatid) !== '6') return;
  if (!Array.isArray(game.players) || game.players.length < 2 || game.players.length > 16) return;
  const players = game.players.map(object);
  const keys = players.map(playerKey);
  if (keys.filter(key => key === owner).length !== 1) return;
  const winners = Array.isArray(game.winners) && game.winners.length
    ? game.winners.map(playerKey) : game.winner == null ? [] : [playerKey(game.winner)];
  if (winners.some(key => !key || keys.filter(k => k === key).length !== 1)) return;
  return {
    id: gameId, startedAt: new Date(start).toISOString(), endedAt: new Date(end).toISOString(),
    seats: players.map((player, index) => {
      const deck = object(player.deck);
      return {
        mine: keys[index] === owner,
        name: label(player.firstname) || label(player.username) || 'Guest ' + (index + 1),
        deck: label(deck.name), commander: label(deck.commander_name),
        won: winners.includes(keys[index]!),
      };
    }),
  };
}

export function readMythicHistory(value: unknown) {
  const file = object(value);
  const owner = id(object(file.me).id);
  if (!owner || !Array.isArray(file.games) || file.source !== 'mythic.tools') {
    throw new Error('Choose a Mythic Tools game history JSON with source, me.id and games.');
  }
  const seen = new Set<string>();
  const games = [];
  let duplicates = 0;
  let skipped = 0;
  for (const row of file.games) {
    const game = parseGame(row, owner);
    if (!game) skipped++;
    else if (seen.has(game.id)) duplicates++;
    else {
      seen.add(game.id);
      games.push(game);
    }
  }
  return { games, duplicates, skipped, ownerName: label(object(file.me).name) || owner };
}

export type MythicGame = ReturnType<typeof readMythicHistory>['games'][number];
