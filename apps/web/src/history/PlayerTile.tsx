import { PlayerAvatar } from '../ui/PlayerAvatar';
import { useState } from 'react';
import type { GameRecordParticipant, GameResultType } from '@podyguard/shared';
import { cx } from '../ui/cx';

const outcomes = {
  WIN: { label: 'Won', color: 'text-gain' },
  LOSS: { label: 'Lost', color: 'text-history-loss' },
  DRAW: { label: 'Draw', color: 'text-history-draw' },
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
      <PlayerAvatar name={name} avatar={player.avatar} className="absolute inset-1 size-[calc(100%-0.5rem)]" />
      {cards.length > 0 && (
        <div className="absolute inset-0 flex group has-[img]:bg-abyss">
          {cards.map(card => <CommanderPortrait key={card.artCropUri || card.name} commander={card} />)}
          <PlayerAvatar name={name} avatar={player.avatar}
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
