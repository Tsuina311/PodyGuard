import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../ui/cx';
import { inBoardOverlayClass, trackerOverlayClass } from './board-frame';
import { playerDialogTurnClass, sidewaysFacing, type PlayerFacing } from './seat-layout';

type Props = {
  label: string;
  facing: PlayerFacing;
  onClose: () => void;
  viewport?: boolean;
  children: ReactNode;
};

export function PlayerDialog({ label, facing, onClose, viewport = false, children }: Props) {
  const turn = playerDialogTurnClass(facing);
  const sideways = sidewaysFacing(facing);

  const padding = 'p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]';
  const frame = viewport
    ? trackerOverlayClass()
    : sideways
      ? cx('flex', turn, padding)
      : inBoardOverlayClass(turn, padding);

  const dialog = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className={cx('z-50 bg-void/95 backdrop-blur-sm', frame)}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {viewport ? (
        <div className={cx(
          'flex min-h-0 min-w-0',
          padding,
          sideways ? turn : cx('relative h-full w-full', turn),
        )}>
          {children}
        </div>
      ) : (
        <div className="flex h-full w-full min-h-0 min-w-0">{children}</div>
      )}
    </div>
  );

  return viewport ? createPortal(dialog, document.body) : dialog;
}
