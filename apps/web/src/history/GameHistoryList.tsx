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
    <span className={`shrink-0 font-mono text-xs font-bold tracking-wider uppercase ${outcome.color}`}>
      {result === 'DRAW' ? 'Draw' : `You ${outcome.label.toLowerCase()}`}
    </span>
  );
}

export function GameMetadata({ record, viewer }: { record: GameRecord; viewer: HistoryViewer }) {
  const mode = isLimitedMode(record.gameMode)
    ? LIMITED_MODE_LABELS[record.gameMode]
    : STANDALONE_GAME_MODES.find(item => item.id === record.gameMode)?.label ?? record.gameMode;
  const time = record.endedAt ?? record.startedAt ?? record.createdAt;
  const seconds = record.durationSeconds;
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-neon/15 bg-linear-to-r from-neon/10 to-transparent px-3 py-2">
      <h4 className="flex flex-wrap items-center gap-x-2 font-display text-xs font-bold tracking-widest text-neon uppercase">
        {mode}
        {record.poolId && <Badge tone="ready">{poolShortLabel(record.poolId)}</Badge>}
      </h4>
      <ViewerResult record={record} viewer={viewer} />
      <p className="w-full font-mono text-[10px] leading-4 text-muted">
        <time dateTime={time}>{new Date(time).toLocaleString(undefined, {
          month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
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
    </li>
  );
}

export function GameDetails({ record, showCommanders }: { record: GameRecord; showCommanders: boolean }) {
  return (
    <div className="min-w-0 flex-1">
      <ul className="divide-y divide-muted/15">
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
    <article className="@container relative overflow-hidden rounded-xl border border-neon/25 bg-void/60 text-sm">
      <span aria-hidden className="absolute inset-x-6 top-0 h-px bg-linear-to-r from-transparent via-neon to-transparent" />
      <GameMetadata record={record} viewer={viewer} />
      <div className="flex items-center gap-3 p-2.5">
        {record.participants.length > 0 && (
          <div className="w-[clamp(5rem,36cqi,8rem)] shrink-0">
            <PlayerGrid players={record.participants} showCommanders={showCommanders} />
          </div>
        )}
        <GameDetails record={record} showCommanders={showCommanders} />
      </div>
    </article>
  );
}

export function GameHistoryList({ records, viewer }: { records: GameRecord[]; viewer: HistoryViewer }) {
  return (
    <ul className="space-y-3">
      {records.map(record => <li key={record.id}><GameHistoryRow record={record} viewer={viewer} /></li>)}
    </ul>
  );
}
