/**
 * Seat geometry for the life board.
 *
 * A two-player wide board is two columns, and on a tall phone each total turns
 * to face the player on that side. Portrait stacks the two seats and leaves
 * both totals upright. Pods of three or more keep their own grid.
 */

/** How the board uses the screen. */
export type DuelBoardLayout = 'wide' | 'portrait' | 'table';

export function duelBoardLayouts(count: number, sharedLife = false): DuelBoardLayout[] {
  if (count === 4 && !sharedLife) return ['wide', 'table'];
  return count >= 2 ? ['wide', 'portrait'] : ['wide'];
}

/** Both layouts stretch to the cell. The grid, not a square, sets the shape. */
export function duelBoardFrameClass(_layout: DuelBoardLayout): string {
  return '';
}

export function duelSeatClass(_layout: DuelBoardLayout): string {
  return '';
}

/**
 * Wide puts the first seat on the right and the second on the left, which is
 * where they land when the stacked board is turned onto its side.
 */
export function duelSeatPlaceClass(
  layout: DuelBoardLayout,
  index: number,
): string {
  if (layout !== 'wide') {
    return '';
  }
  return index === 0 ? 'col-start-2 row-start-1' : 'col-start-1 row-start-1';
}

export type PlayerFacing = -90 | 0 | 90 | 180;

// Clockwise around the table, starting on the left. The whole board
// turns on a tall phone, putting seat one at the top.
export const tableSeats = [
  { place: 'col-start-1 row-start-1 row-span-2', facing: 90 },
  { place: 'col-start-2 row-start-1', facing: 180 },
  { place: 'col-start-3 row-start-1 row-span-2', facing: -90 },
  { place: 'col-start-2 row-start-2', facing: 0 },
] as const;

export function rotateFacing(facing: PlayerFacing, degrees: number): PlayerFacing {
  const turn = (facing + degrees + 360) % 360;
  return turn === 270 ? -90 : turn as PlayerFacing;
}

export function duelSeatFacing(
  layout: DuelBoardLayout,
  index: number,
  sideways: boolean,
): PlayerFacing {
  if (layout === 'portrait') return index === 0 ? 180 : 0;
  if (sideways) return index === 0 ? -90 : 90;
  return 0;
}

export function sidewaysFacing(facing: PlayerFacing): boolean {
  return facing === -90 || facing === 90;
}

export function facingClass(facing: PlayerFacing): string {
  if (facing === -90) return '-rotate-90';
  if (facing === 90) return 'rotate-90';
  if (facing === 180) return 'rotate-180';
  return '';
}

export function playerCardFaceClass(facing: PlayerFacing): string {
  const box = sidewaysFacing(facing)
    ? 'absolute top-1/2 left-1/2 h-[100cqw] w-[100cqh] -translate-x-1/2 -translate-y-1/2'
    : 'absolute inset-0';
  return [box, facingClass(facing)].filter(Boolean).join(' ');
}

export function duelSeatFaceClass(
  layout: DuelBoardLayout,
  index: number,
  sideways: boolean,
): string {
  return playerCardFaceClass(duelSeatFacing(layout, index, sideways));
}

/** The center clock turns with a sideways wide board so it reads the same way. */
export function duelClockFaceClass(sideways: boolean): string {
  return sideways ? 'rotate-90' : '';
}

/**
 * How a full-screen sheet turns so it reads the same way as that seat.
 * Wide on a tall phone swaps the box and turns toward the side. Portrait
 * turns the upper player's sheet around; the lower one stays upright.
 */
export function duelPlayerSheetTurnClass(
  layout: DuelBoardLayout,
  index: number,
  sideways: boolean,
): string {
  return playerDialogTurnClass(duelSeatFacing(layout, index, sideways));
}

export function playerDialogTurnClass(facing: PlayerFacing): string {
  const rotation = facingClass(facing);
  return sidewaysFacing(facing)
    ? `absolute top-1/2 left-1/2 h-[100dvw] w-[100dvh] -translate-x-1/2 -translate-y-1/2 ${rotation}`
    : rotation;
}

export function seatGridClass(
  count: number,
  duelLayout?: DuelBoardLayout,
): string {
  if (count === 4 && duelLayout === 'table') return 'grid-cols-[3fr_4.5fr_3fr] grid-rows-2';
  if (count === 2) {
    return duelLayout === 'wide'
      ? 'grid-cols-2 grid-rows-1'
      : 'grid-cols-1 grid-rows-2';
  }
  if (count <= 1) {
    return 'grid-cols-1';
  }
  if (duelLayout && count === 3) return 'grid-cols-2 grid-rows-2';
  if (duelLayout && count === 5) {
    return duelLayout === 'wide' ? 'grid-cols-3 grid-rows-2' : 'grid-cols-2 grid-rows-3';
  }
  if (duelLayout === 'portrait') {
    return count <= 4 ? 'grid-cols-1' : 'grid-cols-2';
  }
  if (duelLayout === 'wide') {
    return count === 4 ? 'grid-cols-2 grid-rows-2' : 'grid-cols-3';
  }
  if (count === 3) {
    return 'grid-cols-1 landscape:grid-cols-3';
  }
  if (count === 4) {
    // Explicit 2×2 so every seat gets the same fr track on tall phones.
    return 'grid-cols-1 landscape:grid-cols-2 landscape:grid-rows-2';
  }
  if (count === 6) {
    return 'grid-cols-2 landscape:grid-cols-3 landscape:grid-rows-2';
  }
  return 'grid-cols-2 landscape:grid-cols-3';
}

/** Both edges are explicit so an absolute dial is centered within the cell. */
export function matchDialCellClass(count: number, layout: DuelBoardLayout): string {
  if (count === 3 || (count === 5 && layout === 'wide')) {
    return 'col-start-2 col-end-3 row-start-2 row-end-3';
  }
  if (count === 5) return 'col-start-2 col-end-3 row-start-3 row-end-4';
  return '';
}

/**
 * Which seats sit across the table in a landscape pod. Their inner face and
 * player sheets turn 180 degrees while the grid and center clock stay fixed.
 */
export function seatFacesAway(
  count: number,
  index: number,
  layout: 'default' | 'star' = 'default',
  options: {
    archenemy?: boolean;
    archenemyId?: string | null;
    playerId?: string;
  } = {},
): boolean {
  if (options.archenemy) {
    return options.playerId === options.archenemyId;
  }
  if (count === 2) {
    return index === 0;
  }
  if (count <= 3) {
    return false;
  }
  if (layout === 'star' && count === 5) {
    return index === 0 || index === 1 || index === 4;
  }
  if (count === 4) {
    return index < 2;
  }
  if (count === 5) {
    return index < 3;
  }
  return index < Math.ceil(count / 2);
}
