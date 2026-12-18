import { useState } from 'react';
import type { GameRecordParticipant, GameResultType } from '@podyguard/shared';
import { cx } from '../ui/cx';
import portraits from './portraits.webp';

const outcomes = {
  WIN: { label: 'Won', color: 'text-gain' },
  LOSS: { label: 'Lost', color: 'text-danger' },
  DRAW: { label: 'Draw', color: 'text-warning' },
  BYE: { label: 'Bye', color: 'text-muted' },
  COMPLETED_NO_WINNER: { label: 'No winner', color: 'text-muted' },
} satisfies Record<GameResultType, { label: string; color: string }>;

export function gameOutcome(result?: GameResultType) {
  return result ? outcomes[result] : { label: 'Unreported', color: 'text-muted' };
}

export function ResultDot({ result }: { result?: GameResultType }) {
  const { label, color } = gameOutcome(result);
  return (
    <span role="img" aria-label={label} title={label}
      className={cx('relative block size-2.5 rounded-full bg-current ring-2 ring-void', color)}>
      {(result === 'WIN' || result === 'LOSS' || result === 'DRAW') && (
        <span className="absolute inset-0 rounded-full bg-current opacity-60 motion-safe:animate-ping" />
      )}
    </span>
  );
}

export function PlayerAvatar({ name, portrait, className }: {
  name: string;
  portrait: number;
  className?: string;
}) {
  return (
    <span role="img" aria-label={name} className={cx('block bg-hull bg-no-repeat', className)}
      style={{
        backgroundImage: `url(${portraits})`,
        backgroundSize: '400% 400%',
        backgroundPosition: `${(portrait % 4) * 100 / 3}% ${Math.floor(portrait / 4) * 100 / 3}%`,
      }} />
  );
}

type Art = { name: string; artCropUri?: string };

export function recordedCommanders(player: GameRecordParticipant): Art[] {
  if (player.commandersSnapshot?.length) return player.commandersSnapshot;
  return player.commanderNameSnapshot ? [{ name: player.commanderNameSnapshot }] : [];
}

export function CommanderPortrait({ commander }: { commander: Art }) {
  const [failed, setFailed] = useState(false);
  const art = commander.artCropUri;
  const hasCrop = art?.startsWith('https://cards.scryfall.io/') && !art.includes('00000000-0000-0000-0000-000000000000');
  const src = hasCrop ? art : `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(commander.name)}&format=image&version=art_crop`;
  if (failed) return null;
  return (
    <img alt={commander.name} src={src} loading="lazy" decoding="async" referrerPolicy="no-referrer"
      className="h-full min-w-0 flex-1 object-cover" onError={() => setFailed(true)} />
  );
}

export function PlayerTile({ player, portrait, showCommanders }: {
  player: GameRecordParticipant;
  portrait: number;
  showCommanders: boolean;
}) {
  const cards = showCommanders ? recordedCommanders(player) : [];
  const name = player.displayNameSnapshot;
  const title = [name, ...cards.map(card => card.name), gameOutcome(player.resultType).label].join(' · ');
  return (
    <div role="img" aria-label={title} title={title} className="relative aspect-square min-w-0 overflow-hidden rounded-lg bg-abyss">
      <PlayerAvatar name={name} portrait={portrait} className="absolute inset-0" />
      {cards.length > 0 && (
        <div className="absolute inset-0 flex group has-[img]:bg-abyss">
          {cards.map(card => <CommanderPortrait key={card.artCropUri || card.name} commander={card} />)}
          <PlayerAvatar name={name} portrait={portrait}
            className="absolute bottom-1 left-1 hidden size-[42%] rounded-full ring-1 ring-white/80 group-has-[img]:block" />
        </div>
      )}
      <span className="absolute right-1.5 bottom-1.5">
        <ResultDot result={player.resultType} />
      </span>
    </div>
  );
}

// Keep portraits stable between games and avoid assigning the same portrait twice at a table.
function portraitIndex(player: GameRecordParticipant, used: Set<number>) {
  const identity = player.userAccountId ?? player.guestProfileId ?? player.displayNameSnapshot.toLowerCase();
  let hash = 0;
  for (const char of identity) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  let index = hash % 16;
  while (used.size < 16 && used.has(index)) index = (index + 1) % 16;
  used.add(index);
  return index;
}

export function PlayerGrid({ players, showCommanders }: {
  players: GameRecordParticipant[];
  showCommanders: boolean;
}) {
  const used = new Set<number>();
  return (
    <div className={cx('grid gap-1 self-start rounded-xl border border-muted/20 bg-void/70 p-1',
      players.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
      {players.map(player => (
        <PlayerTile key={player.id} player={player} portrait={portraitIndex(player, used)} showCommanders={showCommanders} />
      ))}
    </div>
  );
}
