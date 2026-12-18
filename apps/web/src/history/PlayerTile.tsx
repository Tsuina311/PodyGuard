import { useState } from 'react';
import type { GameRecordParticipant, GameResultType } from '@podyguard/shared';
import { cx } from '../ui/cx';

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
      className={cx('relative block size-2 rounded-full bg-current ring-1 ring-void shadow-[0_0_8px_2px_currentColor]', color)}>
      {(result === 'WIN' || result === 'LOSS' || result === 'DRAW') && (
        <span className="absolute inset-0 rounded-full bg-current opacity-50 motion-safe:animate-ping [animation-duration:2s]" />
      )}
    </span>
  );
}

export function PlayerAvatar({ name, className }: { name: string; className?: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2)
    .map(word => Array.from(word)[0]).join('').toUpperCase() || '?';
  return (
    <svg role="img" aria-label={name} viewBox="0 0 48 48"
      className={cx('text-neon', className)}>
      <path d="M24 2 44 13v22L24 46 4 35V13Z" className="fill-void stroke-current" />
      <path d="M24 6 40 15v18L24 42 8 33V15Z" className="fill-neon/15" />
      <path d="m15 7 9-5 9 5M4 20v8m40-8v8" stroke="currentColor" strokeWidth="2.5"
        fill="none" className="drop-shadow-[0_0_3px_currentColor]" />
      <text x="24" y="25" dominantBaseline="central" textAnchor="middle"
        className="fill-current font-mono font-bold" fontSize={initials.length > 1 ? 18 : 23}>
        {initials}
      </text>
    </svg>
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

export function PlayerTile({ player, showCommanders }: {
  player: GameRecordParticipant;
  showCommanders: boolean;
}) {
  const cards = showCommanders ? recordedCommanders(player) : [];
  const name = player.displayNameSnapshot;
  const title = [name, ...cards.map(card => card.name), gameOutcome(player.resultType).label].join(' · ');
  return (
    <div role="img" aria-label={title} title={title} className="relative aspect-square min-w-0 overflow-hidden rounded-lg bg-linear-to-br from-neon/15 via-abyss to-plasma/20 ring-1 ring-inset ring-neon/20">
      <PlayerAvatar name={name} className="absolute inset-1 size-[calc(100%-0.5rem)]" />
      {cards.length > 0 && (
        <div className="absolute inset-0 flex group has-[img]:bg-abyss">
          {cards.map(card => <CommanderPortrait key={card.artCropUri || card.name} commander={card} />)}
          <PlayerAvatar name={name}
            className="absolute bottom-0.5 left-0.5 hidden size-[50%] group-has-[img]:block" />
        </div>
      )}
      <span className="absolute right-1.5 bottom-1.5">
        <ResultDot result={player.resultType} />
      </span>
    </div>
  );
}

export function PlayerGrid({ players, showCommanders }: {
  players: GameRecordParticipant[];
  showCommanders: boolean;
}) {
  return (
    <div className={cx('grid gap-1.5 rounded-xl border border-neon/35 bg-void/80 p-1 shadow-lg shadow-neon/10',
      players.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
      {players.map(player => (
        <PlayerTile key={player.id} player={player} showCommanders={showCommanders} />
      ))}
    </div>
  );
}
