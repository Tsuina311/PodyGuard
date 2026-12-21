import type { ReactNode } from 'react';
import { cx } from '../ui/cx';
import { playerCardFaceClass, type PlayerFacing } from './seat-layout';

type Props = {
  playerId: string;
  facing: PlayerFacing;
  className?: string;
  controlsVisible: boolean;
  artwork: ReactNode;
  damageControls?: ReactNode;
  life: ReactNode;
  badges: ReactNode;
  header: ReactNode;
  counters: ReactNode;
  commanderPrompt?: ReactNode;
  actions: ReactNode;
  overlay: ReactNode;
  nameplate?: ReactNode;
  children: ReactNode;
};

export function PlayerCard({
  playerId,
  facing,
  className,
  controlsVisible,
  artwork,
  damageControls,
  life,
  badges,
  header,
  counters,
  commanderPrompt,
  actions,
  overlay,
  nameplate,
  children,
}: Props) {
  return (
    <article
      data-seat-id={playerId}
      className={cx(
        'relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden transition-transform duration-200 [container-type:size]',
        className,
      )}
    >
      <div
        className={cx('player-card__face', playerCardFaceClass(facing))}
        data-controls-visible={controlsVisible}
      >
        {artwork}
        {damageControls ?? (
          <>
            {life}
            {children}
            <div className="player-card__header pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-end gap-2 py-0.5">
              {header}
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-1.5 py-0.5">
              <div className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {badges}
              </div>
            </div>
            <div className="player-card__controls player-card__controls--left">
              {counters}
              {commanderPrompt}
            </div>
            <div className="player-card__controls player-card__controls--right">
              {actions}
            </div>
            {overlay}
          </>
        )}
      </div>
      {!damageControls && nameplate}
    </article>
  );
}
