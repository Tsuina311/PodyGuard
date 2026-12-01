import { assetUrl } from '../asset-url';

export type DungeonId =
  | 'lost-mine'
  | 'mad-mage'
  | 'tomb'
  | 'undercity';

/**
 * Room interior measured in pixels on the 488 x 680 card scan. The SVG shares
 * that coordinate space, keeping the overlay aligned at every rendered size.
 */
export type RoomRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type DungeonRoom = {
  id: string;
  name: string;
  effect: string;
  next: string[];
  row: number;
  rect: RoomRect;
};

export type DungeonDefinition = {
  id: DungeonId;
  name: string;
  initiativeOnly?: boolean;
  /** Card scan served from apps/web/public/dungeons. */
  image: string;
  rooms: DungeonRoom[];
};

export type DungeonProgress = {
  dungeonId: DungeonId;
  /** Current room; empty until the entrance is chosen. */
  roomId: string;
  visitedRoomIds: string[];
  completed: boolean;
};

export const DUNGEONS: DungeonDefinition[] = [
  {
    id: 'lost-mine',
    name: 'Lost Mine of Phandelver',
    image: '/dungeons/lost-mine.jpg',
    rooms: [
      room('cave', 'Cave Entrance', 'Scry 1.', ['goblin', 'tunnels'], 1, { x: 41, y: 101, w: 408, h: 98 }),
      room(
        'goblin',
        'Goblin Lair',
        'Create a 1/1 red Goblin creature token.',
        ['store', 'pool'],
        2,
        { x: 41, y: 208, w: 199, h: 120 },
      ),
      room(
        'tunnels',
        'Mine Tunnels',
        'Create a Treasure token.',
        ['pool', 'fungi'],
        2,
        { x: 250, y: 208, w: 199, h: 120 },
      ),
      room(
        'store',
        'Storeroom',
        'Put a +1/+1 counter on target creature.',
        ['temple'],
        3,
        { x: 41, y: 339, w: 123, h: 149 },
      ),
      room(
        'pool',
        'Dark Pool',
        'Each opponent loses 1 life and you gain 1 life.',
        ['temple'],
        3,
        { x: 175, y: 339, w: 141, h: 149 },
      ),
      room(
        'fungi',
        'Fungi Cavern',
        'Target creature gets -4/-0 until your next turn.',
        ['temple'],
        3,
        { x: 327, y: 339, w: 122, h: 149 },
      ),
      room('temple', 'Temple of Dumathoin', 'Draw a card.', [], 4, { x: 41, y: 499, w: 408, h: 91 }),
    ],
  },
  {
    id: 'mad-mage',
    name: 'Dungeon of the Mad Mage',
    image: '/dungeons/mad-mage.jpg',
    rooms: [
      room('portal', 'Yawning Portal', 'You gain 1 life.', ['level'], 1, { x: 41, y: 101, w: 405, h: 44 }),
      room('level', 'Dungeon Level', 'Scry 1.', ['bazaar', 'twisted'], 2, { x: 41, y: 156, w: 405, h: 41 }),
      room('bazaar', 'Goblin Bazaar', 'Create a Treasure token.', ['lost'], 3, { x: 41, y: 208, w: 196, h: 93 }),
      room(
        'twisted',
        'Twisted Caverns',
        "Target creature can't attack until your next turn.",
        ['lost'],
        3,
        { x: 247, y: 208, w: 199, h: 93 },
      ),
      room('lost', 'Lost Level', 'Scry 2.', ['runestone', 'graveyard'], 4, { x: 41, y: 313, w: 405, h: 43 }),
      room(
        'runestone',
        'Runestone Caverns',
        'Exile the top two cards of your library. You may play them.',
        ['deep'],
        5,
        { x: 41, y: 368, w: 196, h: 92 },
      ),
      room(
        'graveyard',
        "Muiral's Graveyard",
        'Create two 1/1 black Skeleton creature tokens.',
        ['deep'],
        5,
        { x: 247, y: 368, w: 199, h: 92 },
      ),
      room('deep', 'Deep Mines', 'Scry 3.', ['lair'], 6, { x: 41, y: 472, w: 405, h: 42 }),
      room(
        'lair',
        "Mad Wizard's Lair",
        'Draw three cards and reveal them. You may cast one of them without paying its mana cost.',
        [],
        7,
        { x: 41, y: 526, w: 405, h: 64 },
      ),
    ],
  },
  {
    id: 'tomb',
    name: 'Tomb of Annihilation',
    image: '/dungeons/tomb.jpg',
    rooms: [
      room(
        'entry',
        'Trapped Entry',
        'Each player loses 1 life.',
        ['veils', 'oubliette'],
        1,
        { x: 41, y: 102, w: 405, h: 96 },
      ),
      room(
        'veils',
        'Veils of Fear',
        'Each player loses 2 life unless they discard a card.',
        ['sandfall'],
        2,
        { x: 41, y: 209, w: 196, h: 119 },
      ),
      room(
        'oubliette',
        'Oubliette',
        'Discard a card and sacrifice an artifact, a creature, and a land.',
        ['cradle'],
        2,
        { x: 247, y: 209, w: 199, h: 251 },
      ),
      room(
        'sandfall',
        'Sandfall Cell',
        'Each player loses 2 life unless they sacrifice an artifact, creature, or land.',
        ['cradle'],
        3,
        { x: 41, y: 340, w: 196, h: 120 },
      ),
      room(
        'cradle',
        'Cradle of the Death God',
        'Create The Atropal, a legendary 4/4 black God Horror creature token with deathtouch.',
        [],
        4,
        { x: 41, y: 472, w: 405, h: 118 },
      ),
    ],
  },
  {
    id: 'undercity',
    name: 'Undercity',
    initiativeOnly: true,
    image: '/dungeons/undercity.jpg',
    rooms: [
      room(
        'secret',
        'Secret Entrance',
        'Search your library for a basic land card, reveal it, put it into your hand, then shuffle.',
        ['forge', 'well'],
        1,
        { x: 41, y: 136, w: 408, h: 69 },
      ),
      room(
        'forge',
        'Forge',
        'Put two +1/+1 counters on target creature.',
        ['trap', 'arena'],
        2,
        { x: 41, y: 216, w: 199, h: 66 },
      ),
      room('well', 'Lost Well', 'Scry 2.', ['arena', 'stash'], 2, { x: 250, y: 216, w: 199, h: 66 }),
      room('trap', 'Trap!', 'Target player loses 5 life.', ['archives'], 3, { x: 41, y: 295, w: 147, h: 91 }),
      room('arena', 'Arena', 'Goad target creature.', ['archives', 'catacombs'], 3, { x: 201, y: 295, w: 92, h: 91 }),
      room('stash', 'Stash', 'Create a Treasure token.', ['catacombs'], 3, { x: 305, y: 295, w: 144, h: 91 }),
      room('archives', 'Archives', 'Draw a card.', ['throne'], 4, { x: 41, y: 400, w: 199, h: 90 }),
      room(
        'catacombs',
        'Catacombs',
        'Create a 4/1 black Skeleton creature token with menace.',
        ['throne'],
        4,
        { x: 250, y: 400, w: 199, h: 90 },
      ),
      room(
        'throne',
        'Throne of the Dead Three',
        'Reveal the top ten cards of your library. Put a creature card from among them onto the battlefield with three +1/+1 counters on it. It gains hexproof until your next turn. Then shuffle.',
        [],
        5,
        { x: 41, y: 503, w: 408, h: 116 },
      ),
    ],
  },
];

export const DUNGEON_COUNT = DUNGEONS.length;

const warmedDungeonArt = new Map<string, HTMLImageElement>();

/** Decode the four card scans early so the picker is not blank on open. */
export function preloadDungeonArt(): void {
  for (const dungeon of DUNGEONS) {
    const src = assetUrl(dungeon.image);
    if (warmedDungeonArt.has(src)) {
      continue;
    }
    const image = new Image();
    image.src = src;
    warmedDungeonArt.set(src, image);
    void image.decode().catch(() => undefined);
  }
}

export function dungeonById(id: DungeonId): DungeonDefinition {
  const dungeon = DUNGEONS.find((row) => row.id === id);
  if (!dungeon) {
    throw new Error('Unknown dungeon.');
  }
  return dungeon;
}

export function roomById(
  dungeon: DungeonDefinition,
  id: string,
): DungeonRoom {
  const found = dungeon.rooms.find((row) => row.id === id);
  if (!found) {
    throw new Error('Unknown dungeon room.');
  }
  return found;
}

export function legalNextRoomIds(progress: DungeonProgress): string[] {
  if (progress.completed) {
    return [];
  }
  const dungeon = dungeonById(progress.dungeonId);
  // Entering a dungeon does not visit the entrance yet — that first click is
  // the venture onto the map.
  if (progress.visitedRoomIds.length === 0) {
    const entrance = dungeon.rooms.find((room) => room.row === 1);
    return entrance ? [entrance.id] : [];
  }
  return roomById(dungeon, progress.roomId).next;
}

function room(
  id: string,
  name: string,
  effect: string,
  next: string[],
  row: number,
  rect: RoomRect,
): DungeonRoom {
  return { id, name, effect, next, row, rect };
}
