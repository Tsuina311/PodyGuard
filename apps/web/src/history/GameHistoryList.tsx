import {
  isGameMode, isLimitedMode, parseRulesFormat, poolShortLabel, usesCommanderRules,
  type GameRecord, type GameRecordParticipant,
} from '@podyguard/shared';
import { LIMITED_MODE_LABELS } from '../limited/limited-view';
import { STANDALONE_GAME_MODES } from '../match-config';
import { Badge } from '../ui/Badge';
import { PlayerGrid, gameOutcome, recordedCommanders } from './PlayerTile';

export function GameMetadata({ record }: { record: GameRecord }) {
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
      <p className="font-mono text-[10px] leading-4 text-muted">
        <time dateTime={time}>{new Date(time).toLocaleString(undefined, {
          month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
        })}</time>
        {seconds != null && ` · ${seconds < 60 ? seconds + 's' : Math.round(seconds / 60) + ' min'}`}
        {record.source === 'MYTHIC_TOOLS' && ' · Mythic Tools'}
      </p>
    </header>
  );
}

export function PlayerResult({ player, showCommanders }: {
  player: GameRecordParticipant;
  showCommanders: boolean;
}) {
  const outcome = gameOutcome(player.resultType);
  const commanders = showCommanders ? recordedCommanders(player).map(card => card.name).join(' + ') : '';
  const detail = commanders || player.deckNameSnapshot;
  return (
    <li className="flex items-start justify-between gap-1.5 py-1 text-xs leading-4">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="font-semibold">{player.displayNameSnapshot}</span>
        {detail && <span className="block text-muted @[28rem]:inline @[28rem]:before:content-['·_'] @[28rem]:before:ml-1">{detail}</span>}
      </span>
      <span className={`shrink-0 font-mono text-[10px] font-semibold tracking-wider uppercase ${outcome.color}`}>{outcome.label}</span>
    </li>
  );
}

export function GameDetails({ record, showCommanders }: { record: GameRecord; showCommanders: boolean }) {
  return (
    <div className="min-w-0 flex-1">
      <ul className="divide-y divide-muted/15">
        {record.participants.map(player => (
          <PlayerResult key={player.id} player={player} showCommanders={showCommanders} />
        ))}
      </ul>
    </div>
  );
}

export function GameHistoryRow({ record }: { record: GameRecord }) {
  const showCommanders = isGameMode(record.gameMode)
    ? usesCommanderRules(record.gameMode, parseRulesFormat(record.format))
    : record.format === 'commander';
  return (
    <article className="@container relative overflow-hidden rounded-xl border border-neon/25 bg-void/60 text-sm">
      <span aria-hidden className="absolute inset-x-6 top-0 h-px bg-linear-to-r from-transparent via-neon to-transparent" />
      <GameMetadata record={record} />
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

export function GameHistoryList({ records }: { records: GameRecord[] }) {
  return (
    <ul className="space-y-3">
      {records.map(record => <li key={record.id}><GameHistoryRow record={record} /></li>)}
    </ul>
  );
}
