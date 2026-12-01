import type { ReactNode } from 'react';
import { cx } from '../ui/cx';
import { playerCardFaceClass, type PlayerFacing } from './seat-layout';

type Props = {
  playerId: string;
  facing: PlayerFacing;
  className?: string;
  controlsVisible: boolean;
  swapRails: boolean;
  centerActions: boolean;
  artwork: ReactNode;
  life: ReactNode;
  badges: ReactNode;
  header: ReactNode;
  counters: ReactNode;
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
  swapRails,
  centerActions,
  artwork,
  life,
  badges,
  header,
  counters,
  actions,
  overlay,
  nameplate,
  children,
}: Props) {
  const railClass = cx(
    'player-card__rail pointer-events-none absolute inset-y-0 z-20 flex flex-col items-center overflow-y-auto overscroll-contain',
    controlsVisible && 'player-card__rail--open',
  );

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
        <div className={cx(railClass, swapRails ? 'right-0' : 'left-0', centerActions && '[justify-content:safe_center]')}>
          {counters}
        </div>
        <div className={cx(railClass, swapRails ? 'left-0' : 'right-0')}>
          {actions}
        </div>
        {overlay}
      </div>
      {nameplate}
    </article>
  );
}
