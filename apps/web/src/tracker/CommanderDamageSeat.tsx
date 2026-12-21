import { Check, Heart, Minus, Plus, Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cx } from '../ui/cx';
import { playerCardFaceClass, type PlayerFacing } from './seat-layout';
import type { TrackerPlayer } from './engine';

type Props = {
  player: TrackerPlayer;
  target: TrackerPlayer;
  opponent: boolean;
  shared: boolean;
  controlsFacing: PlayerFacing;
  disabled: boolean;
  onChange: (commanderId: string, delta: number) => void;
  onClose: () => void;
};

/** Leave the seat and its artwork in place. Only the controls face the recipient. */
export function CommanderDamageSeat({
  player, target, opponent, shared, controlsFacing, disabled, onChange, onClose,
}: Props) {
  const { t } = useTranslation();
  if (player.id === target.id) {
    return (
      <button type="button" aria-label={t('tracker.closeCommanderDamage')} onClick={onClose}
        className="absolute inset-0 flex flex-col items-center justify-center gap-[3cqh] overflow-hidden rounded-[inherit] bg-void/65 px-2 text-ink ring-2 ring-inset ring-neon">
        <span className="max-w-full truncate text-xs font-semibold">
          {shared ? t('tracker.sharedCommanderDamage') : player.name}
        </span>
        <span className="flex items-center gap-2 font-display text-[clamp(1.25rem,min(22cqw,26cqh),4rem)] leading-none font-bold tabular-nums" aria-live="polite">
          <Heart aria-hidden className="size-[0.55em] text-neon" />{player.life}
        </span>
        <span className="flex items-center gap-1 rounded-full bg-neon px-3 py-1 text-sm font-bold text-void">
          <Check size={16} aria-hidden />{t('common.close')}
        </span>
      </button>
    );
  }

  if (!opponent) {
    return (
      <div className={cx(
        playerCardFaceClass(controlsFacing),
        'flex flex-col items-center justify-center bg-void/70 text-muted',
      )}>
        <span className="max-w-full truncate text-sm font-semibold">{player.name}</span>
        <span className="font-display text-2xl tabular-nums">{player.life}</span>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 flex gap-px">
      {player.commanders.map(commander => {
        const value = target.commanderDamage[commander.id] ?? 0;
        const labels = { owner: player.name, name: commander.name };
        return (
          <div key={commander.id} className="relative min-w-0 flex-1 [container-type:size]">
            <div className={cx(
              playerCardFaceClass(controlsFacing),
              'bg-void/25 ring-1 ring-inset ring-neon/40 [container-type:size]',
            )}>
              <div className="commander-damage-controls absolute inset-0 flex">
                <button type="button" aria-label={t('tracker.removeCommanderDamage', labels)}
                  className="flex min-h-0 min-w-0 flex-1 touch-manipulation items-center justify-center text-ink active:bg-danger/30 disabled:opacity-30"
                  disabled={disabled || value === 0} onClick={() => onChange(commander.id, -1)}>
                  <Minus className="size-7 rounded-full bg-void/80 p-1" aria-hidden />
                </button>
                <button type="button" aria-label={t('tracker.addCommanderDamage', labels)}
                  className="flex min-h-0 min-w-0 flex-1 touch-manipulation items-center justify-center text-neon active:bg-neon/30"
                  disabled={disabled} onClick={() => onChange(commander.id, 1)}>
                  <Plus className="size-7 rounded-full bg-void/80 p-1" aria-hidden />
                </button>
              </div>
              <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center gap-0.5">
                <span className="max-w-[min(95%,max(44cqw,65cqh))] truncate rounded bg-void/85 px-1 text-xs font-semibold text-ink">
                  {player.commanders.length > 1 ? commander.name : player.name}
                </span>
                <span className={cx('flex items-center justify-center gap-1 rounded-lg bg-void/90 px-1 font-display text-[clamp(1rem,min(16cqw,20cqh),3rem)] leading-tight font-bold tabular-nums',
                  value ? 'text-neon' : 'text-ink')}>
                  <Shield className="size-[0.65em]" aria-hidden />{value}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
