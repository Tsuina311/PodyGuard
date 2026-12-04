import { useId, useState } from 'react';
import { Clock3, Minus, Plus } from 'lucide-react';
import { Button } from '../ui/Button';
import { InfoTip } from '../ui/InfoTip';
import { limitedModeConfig, plannedLimitedRounds, type LimitedEventModeConfig, type LimitedMode } from '@podyguard/shared';
import { useTranslation } from 'react-i18next';
import { cx } from '../ui/cx';
import { LIMITED_MODE_LABELS } from './limited-view';

/** Swiss Limited matches are always 1v1; cohort size is the queue/pod, not the table. */
export function limitedCohortSummary(mode: LimitedMode, playerCount: number): {
  players: number;
  pairing: 'swiss-1v1';
} {
  return { players: playerCount, pairing: 'swiss-1v1' };
}

export function LimitedFormatTiles({
  modes,
  selected,
  onSelect,
  name,
}: {
  modes: readonly LimitedMode[];
  selected: LimitedMode | null;
  onSelect: (mode: LimitedMode) => void;
  name: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {modes.map((mode) => (
        <label
          key={mode}
          data-glass-button
          className={cx(
            'cursor-pointer rounded-xl border p-2.5 text-center text-sm font-semibold transition',
            selected === mode
              ? 'border-neon bg-neon/10 text-neon'
              : 'border-muted/20 text-muted hover:border-muted/40',
          )}
        >
          <input
            type="radio"
            name={name}
            aria-label={LIMITED_MODE_LABELS[mode]}
            value={mode}
            checked={selected === mode}
            onChange={() => onSelect(mode)}
            className="sr-only"
          />
          <span className="block">{LIMITED_MODE_LABELS[mode]}</span>
          <span aria-hidden className="mt-1 block text-xs font-normal text-muted">
            {t(limitedModeConfig(mode).minCohortSize === limitedModeConfig(mode).maxCohortSize
              ? 'home.limitedFixedPlayers' : 'home.limitedPlayerGuidance', {
              count: limitedModeConfig(mode).preferredCohortSize,
              min: limitedModeConfig(mode).minCohortSize,
              max: limitedModeConfig(mode).maxCohortSize,
            })}
          </span>
        </label>
      ))}
    </div>
  );
}

/** Player choices follow the supported range for the selected format. */
export function LimitedPodSize({ mode, value, onChange }: {
  mode: LimitedMode; value: number; onChange: (count: number) => void;
}) {
  const { t } = useTranslation();
  const config = limitedModeConfig(mode);
  const maximum = config.maxCohortSize ?? config.preferredCohortSize ?? config.minCohortSize;
  return <div role="group" aria-label={t('common.players')} className="mb-4 flex flex-wrap items-center gap-3">
    <span className="text-sm font-medium text-muted">{t('common.players')}</span>
    <div className="flex gap-2">
      {Array.from({ length: maximum - config.minCohortSize + 1 }, (_, index) => config.minCohortSize + index)
        .map(count => maximum === config.minCohortSize
          ? <span key={count} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-muted/20 bg-ink/5 text-sm font-semibold text-ink">{count}</span>
          : <Button key={count} size="sm" variant={value === count ? 'neon' : 'glass'} className="min-w-11"
              aria-pressed={value === count} onClick={() => onChange(count)}>{count}</Button>)}
    </div>
  </div>;
}

type LimitedTimingFields = {
  matchStructure: 'BO1' | 'BO3';
  totalRounds: number | 'AUTO';
  roundMinutes: number;
  deckbuildingMinutes: number;
  draftMinutes?: number;
  mode: LimitedMode;
};

export function limitedTimeBudget(value: LimitedTimingFields, playerCount: number) {
  const rounds = plannedLimitedRounds(value.mode, playerCount);
  const draft = limitedModeConfig(value.mode).hasDraftPhase ? value.draftMinutes ?? 50 : 0;
  return { rounds, minutes: draft + value.deckbuildingMinutes + rounds * value.roundMinutes };
}

function TimerRow({ label, inputLabel, minutes, onChange }: {
  label: string; inputLabel: string; minutes: number; onChange: (minutes: number) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const step = (amount: number) => {
    setDraft(null);
    onChange(Math.max(1, minutes + amount));
  };
  const buttonClass = 'inline-flex size-8 shrink-0 sm:size-9 items-center justify-center rounded-lg border border-muted/20 bg-ink/5 text-muted transition hover:border-neon/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-neon disabled:opacity-30';
  return <div className="flex items-center justify-between gap-2 py-2.5">
    <label className="min-w-0 text-xs text-ink sm:text-sm" htmlFor={id}>{label}</label>
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" className={buttonClass} disabled={minutes <= 1}
        aria-label={t('home.limitedDecreaseTimer', { timer: label })} onClick={() => step(-5)}><Minus size={14} aria-hidden /></button>
      <input id={id} aria-label={inputLabel} type="number" inputMode="numeric" min={1} step={1}
        value={draft ?? minutes} onBlur={() => setDraft(null)}
        onChange={event => {
          const text = event.target.value;
          setDraft(text);
          const next = Number(text);
          if (text && Number.isSafeInteger(next) && next >= 1) onChange(next);
        }}
        className="h-9 w-10 rounded-lg sm:w-12 border border-muted/20 bg-void/60 text-center text-base font-semibold tabular-nums text-ink outline-none focus:border-neon/60 focus:ring-1 focus:ring-neon/30 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
      <span className="text-[0.65rem] text-muted sm:text-xs">{t('home.limitedMinuteUnit')}</span>
      <button type="button" className={buttonClass}
        aria-label={t('home.limitedIncreaseTimer', { timer: label })} onClick={() => step(5)}><Plus size={14} aria-hidden /></button>
    </div>
  </div>;
}

export function LimitedTimingControls({ value, playerCount, onChange }: {
  value: LimitedTimingFields;
  playerCount: number;
  onChange: (patch: Partial<LimitedTimingFields>) => void;
}) {
  const { t } = useTranslation();
  const budget = limitedTimeBudget(value, playerCount);
  const hours = Math.floor(budget.minutes / 60);
  const minutes = budget.minutes % 60;
  const duration = [hours ? t('home.limitedHoursShort', { count: hours }) : '',
    minutes || !hours ? t('home.limitedMinutesShort', { count: minutes }) : ''].filter(Boolean).join(' ');
  const update = (patch: Partial<LimitedTimingFields>) => onChange({ ...patch, totalRounds: 'AUTO' });
  return <div className="mb-5">
    <div role="group" aria-label={t('home.limitedBestOf')} className="mb-4 flex flex-wrap items-center gap-3">
      <span className="text-sm font-medium text-muted">{t('home.limitedBestOf')}:</span>
      <div className="flex gap-2">
        {([1, 3] as const).map(bestOf => <Button key={bestOf} size="sm" className="min-w-11"
          variant={value.matchStructure === ('BO' + bestOf) ? 'neon' : 'glass'}
          aria-pressed={value.matchStructure === ('BO' + bestOf)}
          onClick={() => update({ matchStructure: bestOf === 1 ? 'BO1' : 'BO3' })}>{bestOf}</Button>)}
      </div>
      <InfoTip topic={t('home.limitedBestOf')}>{t('home.limitedMatchHelp.' + value.matchStructure)}</InfoTip>
    </div>
    <section aria-label={t('home.limitedTimers')} className="rounded-2xl border border-muted/20 bg-void/25 px-3 py-3 sm:px-4">
      <h3 className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-wider text-muted uppercase">
        <Clock3 size={14} aria-hidden />{t('home.limitedTimers')}
      </h3>
      <div className="divide-y divide-muted/10">
        <TimerRow label={t('home.limitedTimerRound')} inputLabel={t('home.limitedRoundMinutes')}
          minutes={value.roundMinutes} onChange={roundMinutes => update({ roundMinutes })} />
        <TimerRow label={t('home.limitedTimerDeckbuilding')} inputLabel={t('home.limitedDeckMinutes')}
          minutes={value.deckbuildingMinutes} onChange={deckbuildingMinutes => update({ deckbuildingMinutes })} />
        {limitedModeConfig(value.mode).hasDraftPhase && <TimerRow label={t('home.limitedTimerDraft')}
          inputLabel={t('home.limitedDraftMinutes')} minutes={value.draftMinutes ?? 50}
          onChange={draftMinutes => update({ draftMinutes })} />}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-neon/20 pt-3">
        <div className="flex items-center gap-1 text-xs text-muted">
          {t('home.limitedEstimatedTotal')}
          <InfoTip topic={t('home.limitedEstimatedTotal')}>{t('home.limitedEstimateHelp')}</InfoTip>
        </div>
        <div aria-live="polite" className="text-right">
          <p className="font-display text-lg font-semibold tabular-nums text-ink">{duration}</p>
          <p className="text-xs text-muted">{t('home.limitedPlannedRounds', { count: budget.rounds })}</p>
        </div>
      </div>
    </section>
  </div>;
}

export function patchHostLimitedConfig(
  configs: LimitedEventModeConfig[],
  mode: LimitedMode,
  patch: Partial<LimitedEventModeConfig>,
): LimitedEventModeConfig[] {
  return configs.map((row) =>
    row.mode === mode ? { ...row, ...patch, mode } : row,
  );
}

export function selectExclusiveHostLimitedMode(
  configs: LimitedEventModeConfig[],
  mode: LimitedMode,
): LimitedEventModeConfig[] {
  return configs.map((row) => ({
    ...row,
    enabled: row.mode === mode,
  }));
}

export function focusedHostLimitedConfig(
  configs: LimitedEventModeConfig[],
): LimitedEventModeConfig | undefined {
  return (
    configs.find((row) => row.enabled) ??
    configs[0]
  );
}
