import {
  isGameMode, isLimitedMode, parseRulesFormat, poolShortLabel, usesCommanderRules,
  type GameRecord, type GameRecordParticipant,
} from '@podyguard/shared';
import { LIMITED_MODE_LABELS } from '../limited/limited-view';
import { STANDALONE_GAME_MODES } from '../match-config';
import { PlayerGrid, gameOutcome, recordedCommanders } from './PlayerTile';

export function GameMetadata({ record }: { record: GameRecord }) {
  const mode = isLimitedMode(record.gameMode)
    ? LIMITED_MODE_LABELS[record.gameMode]
    : STANDALONE_GAME_MODES.find(item => item.id === record.gameMode)?.label ?? record.gameMode;
  const time = record.endedAt ?? record.startedAt ?? record.createdAt;
  const seconds = record.durationSeconds;
  return (
    <header className="space-y-0.5">
      <h4 className="flex flex-wrap items-center gap-x-2 font-semibold text-ink">
        {mode}
        {record.poolId && <span className="font-mono text-xs text-neon">{poolShortLabel(record.poolId)}</span>}
      </h4>
      <p className="text-[11px] leading-4 text-muted">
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
      <span className={outcome.color}>{outcome.label}</span>
    </li>
  );
}

export function GameDetails({ record, showCommanders }: { record: GameRecord; showCommanders: boolean }) {
  return (
    <div className="min-w-0 flex-1">
      <GameMetadata record={record} />
      <ul className="mt-1.5 divide-y divide-muted/15">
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
    <article className="@container flex items-start gap-3 py-4 text-sm">
      {record.participants.length > 0 && (
        <div className="w-[clamp(5rem,34cqi,8rem)] shrink-0">
          <PlayerGrid players={record.participants} showCommanders={showCommanders} />
        </div>
      )}
      <GameDetails record={record} showCommanders={showCommanders} />
    </article>
  );
}

export function GameHistoryList({ records }: { records: GameRecord[] }) {
  return (
    <ul className="divide-y divide-muted/20">
      {records.map(record => <li key={record.id}><GameHistoryRow record={record} /></li>)}
    </ul>
  );
}
