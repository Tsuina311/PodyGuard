import { ChevronDown } from 'lucide-react';
import {
  isGameMode, isLimitedMode, parseRulesFormat, poolShortLabel, usesCommanderRules,
  type GameRecord, type GameRecordParticipant,
} from '@podyguard/shared';
import { LIMITED_MODE_LABELS } from '../limited/limited-view';
import { STANDALONE_GAME_MODES } from '../match-config';
import { Badge } from '../ui/Badge';
import { PlayerGrid, gameOutcome, recordedCommanders } from './PlayerTile';

export type HistoryViewer = { accountId: string; guestIds: ReadonlySet<string> };

export function ViewerResult({ record, viewer }: { record: GameRecord; viewer: HistoryViewer }) {
  const seat = record.participants.find(p => p.userAccountId === viewer.accountId)
    ?? record.participants.find(p => !p.userAccountId && p.guestProfileId && viewer.guestIds.has(p.guestProfileId));
  const result = seat?.resultType;
  if (result !== 'WIN' && result !== 'LOSS' && result !== 'DRAW') return null;
  const outcome = gameOutcome(result);
  return (
    <span className={`shrink-0 font-mono text-sm font-bold tracking-wider uppercase ${outcome.color}`}>
      {result === 'DRAW' ? 'Draw' : `You ${outcome.label.toLowerCase()}`}
    </span>
  );
}

function gameTime(record: GameRecord) {
  return record.endedAt ?? record.startedAt ?? record.createdAt;
}

export function GameSummary({ record, viewer, showCommanders }: {
  record: GameRecord;
  viewer: HistoryViewer;
  showCommanders: boolean;
}) {
  const time = gameTime(record);
  return (
    <summary className="flex cursor-pointer list-none items-center gap-3 bg-linear-to-r from-neon/5 to-transparent p-2 pr-3 hover:bg-neon/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neon [&::-webkit-details-marker]:hidden">
      {record.participants.length > 0 && (
        <span aria-hidden className="w-[clamp(5rem,29cqi,6rem)] shrink-0">
          <PlayerGrid players={record.participants} showCommanders={showCommanders} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <time dateTime={time} className="font-display text-sm font-semibold text-ink">
          {new Date(time).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
        </time>
        <ViewerResult record={record} viewer={viewer} />
      </span>
      <ChevronDown aria-hidden size={18} className="shrink-0 text-neon motion-safe:transition-transform group-open/game:rotate-180" />
    </summary>
  );
}

export function GameMetadata({ record }: { record: GameRecord }) {
  const mode = isLimitedMode(record.gameMode)
    ? LIMITED_MODE_LABELS[record.gameMode]
    : STANDALONE_GAME_MODES.find(item => item.id === record.gameMode)?.label ?? record.gameMode;
  const time = gameTime(record);
  const seconds = record.durationSeconds;
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-y border-neon/15 bg-linear-to-r from-neon/10 to-transparent px-3 py-2">
      <h4 className="flex flex-wrap items-center gap-x-2 font-display text-xs font-bold tracking-widest text-neon uppercase">
        {mode}
        {record.poolId && <Badge tone="ready">{poolShortLabel(record.poolId)}</Badge>}
      </h4>
      <p className="font-mono text-[11px] leading-4 text-muted">
        <time dateTime={time}>{new Date(time).toLocaleTimeString(undefined, {
          hour: 'numeric', minute: '2-digit',
        })}</time>
        {seconds != null && ` · ${seconds < 60 ? seconds + 's' : Math.round(seconds / 60) + ' min'}`}
        {record.source === 'MYTHIC_TOOLS' && ' · Mythic Tools'}
      </p>
    </header>
  );
}

export function PlayerDetails({ player, showCommanders }: {
  player: GameRecordParticipant;
  showCommanders: boolean;
}) {
  const commanders = showCommanders ? recordedCommanders(player).map(card => card.name).join(' + ') : '';
  const detail = commanders || player.deckNameSnapshot;
  return (
    <li className="py-1 text-xs leading-4 [overflow-wrap:anywhere]">
      <span className="font-semibold">{player.displayNameSnapshot}</span>
      {detail && <span className="block text-muted @[28rem]:inline @[28rem]:before:content-['·_'] @[28rem]:before:ml-1">{detail}</span>}
      <span className="sr-only"> · {gameOutcome(player.resultType).label}</span>
    </li>
  );
}

export function GameDetails({ record, showCommanders }: { record: GameRecord; showCommanders: boolean }) {
  return (
    <div>
      <GameMetadata record={record} />
      <ul className="divide-y divide-muted/15 px-3 py-1">
        {record.participants.map(player => (
          <PlayerDetails key={player.id} player={player} showCommanders={showCommanders} />
        ))}
      </ul>
    </div>
  );
}

export function GameHistoryRow({ record, viewer }: { record: GameRecord; viewer: HistoryViewer }) {
  const showCommanders = isGameMode(record.gameMode)
    ? usesCommanderRules(record.gameMode, parseRulesFormat(record.format))
    : record.format === 'commander';
  return (
    <details className="@container group/game overflow-hidden rounded-xl border border-neon/25 bg-void/60 text-sm open:border-neon/60">
      <GameSummary record={record} viewer={viewer} showCommanders={showCommanders} />
      <GameDetails record={record} showCommanders={showCommanders} />
    </details>
  );
}

export function GameHistoryList({ records, viewer }: { records: GameRecord[]; viewer: HistoryViewer }) {
  return (
    <ul className="space-y-2">
      {records.map(record => <li key={record.id}><GameHistoryRow record={record} viewer={viewer} /></li>)}
    </ul>
  );
}
