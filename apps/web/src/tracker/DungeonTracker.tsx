import { useId, useState, type ReactNode } from 'react';
import { Check, Flag, Undo2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DUNGEONS,
  dungeonById,
  legalNextRoomIds,
} from './dungeons';
import type { TrackerAction, TrackerState } from './engine';
import { assetUrl } from '../asset-url';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { useLandscape } from './orientation';

type Props = {
  state: TrackerState;
  playerId: string;
  dispatch: (action: TrackerAction) => void;
  onClose: () => void;
  sideways?: boolean;
};

/** Keep scan coordinates intact while cropping the printed footer from view. */
const CARD_W = 488;
const CARD_SCAN_H = 680;
const CARD_H = 636;

/*
  The card stays upright and letterboxes into whatever rectangle it is given.
*/
export function DungeonTracker({ state, playerId, dispatch, onClose, sideways = false }: Props) {
  const { t } = useTranslation();
  const horizontal = useLandscape() !== sideways;
  const cardClipId = useId();
  const progress = state.dungeons[playerId];
  const completedIds = new Set(state.completedDungeons[playerId] ?? []);
  const dungeonStarted = (progress?.visitedRoomIds.length ?? 0) > 0;
  const canStepBack = (progress?.visitedRoomIds.length ?? 0) > 1;
  const stepBack = canStepBack
    ? () => dispatch({ type: 'stepBackDungeon', playerId })
    : !dungeonStarted && progress
      ? () => dispatch({ type: 'leaveDungeon', playerId })
      : undefined;
  const holdsInitiative = state.initiativeId === playerId;
  /*
    Taking the initiative also opens Undercity when this seat is free to enter
    a dungeon. Ask first so a fat-finger tap does not silently seize it.
  */
  const [confirmInitiative, setConfirmInitiative] = useState(false);
  const willEnterUndercity = !progress || progress.completed;

  const takeInitiative = () => {
    dispatch({ type: 'initiative', playerId });
    setConfirmInitiative(false);
  };

  const confirmOverlay = confirmInitiative ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('dungeon.takeInitiativeTitle')}
      className="bg-void/90 absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 overflow-auto rounded-xl p-4 text-center backdrop-blur-sm"
    >
      <Flag
        size={28}
        aria-hidden
        className="text-warning fill-warning/35"
      />
      <p className="font-display text-base font-semibold">
        {t('dungeon.takeInitiativeTitle')}
      </p>
      <p className="text-muted max-w-sm text-xs">
        {willEnterUndercity
          ? t('dungeon.takeInitiativeEnter')
          : t('dungeon.takeInitiativeWait')}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="neon" onClick={takeInitiative}>
          {willEnterUndercity
            ? t('dungeon.takeInitiativeAndEnter')
            : t('dungeon.takeInitiative')}
        </Button>
        <Button
          size="sm"
          variant="glass"
          onClick={() => setConfirmInitiative(false)}
        >
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  ) : null;

  if (!progress || progress.completed) {
    return (
      <Shell horizontal={horizontal} onClose={onClose} onStepBack={stepBack}>
        <div className={cx(
          'relative grid min-h-0 flex-1 gap-1',
          horizontal ? 'grid-cols-4 grid-rows-1' : 'grid-cols-2 grid-rows-2',
        )}>
          {DUNGEONS.map((dungeon) => {
            const isUndercity = dungeon.initiativeOnly;
            /*
              After finishing Undercity you still have the initiative until
              someone takes it. Tapping Undercity again ventures from the start
              (same as the upkeep venture).
            */
            const undercityReenter = isUndercity && holdsInitiative;
            return (
              <div key={dungeon.id} className="grid min-h-0 min-w-0 place-items-center [container-type:size]">
                <button
                  type="button"
                  title={
                    isUndercity
                      ? undercityReenter
                        ? t('dungeon.reenterUndercity')
                        : t('dungeon.takeAndEnterUndercity')
                      : completedIds.has(dungeon.id)
                        ? t('dungeon.completed', { name: dungeon.name })
                        : t('dungeon.ventureInto', { name: dungeon.name })
                  }
                  className={cx(
                    'border-muted/20 relative aspect-[488/636] w-[min(100cqw,calc(100cqh*488/636))] overflow-hidden rounded-[5.33%/4.09%] border transition',
                    isUndercity && !holdsInitiative
                      ? 'hover:border-warning/70 hover:shadow-[0_0_22px_-8px_var(--color-warning)]'
                      : 'hover:border-neon/60 hover:shadow-[0_0_22px_-8px_var(--color-neon)]',
                    completedIds.has(dungeon.id) && 'border-warning/50',
                  )}
                  onClick={() => {
                    if (isUndercity) {
                      if (!holdsInitiative) {
                        setConfirmInitiative(true);
                        return;
                      }
                      dispatch({
                        type: 'enterDungeon',
                        playerId,
                        dungeonId: 'undercity',
                        viaInitiative: true,
                      });
                      return;
                    }
                    dispatch({
                      type: 'enterDungeon',
                      playerId,
                      dungeonId: dungeon.id,
                    });
                  }}
                >
                  <img
                    src={assetUrl(dungeon.image)}
                    alt={dungeon.name}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    className="absolute inset-x-0 top-0 h-auto w-full"
                  />
                  {completedIds.has(dungeon.id) ? (
                    <span className="pointer-events-none absolute inset-x-0 bottom-[3%] flex justify-center px-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-warning/50 bg-void/90 px-2 py-1 text-[0.65rem] leading-none font-semibold tracking-wide text-warning shadow-sm backdrop-blur-md">
                        <Check size={12} aria-hidden className="shrink-0" />
                        {t('dungeon.done')}
                      </span>
                    </span>
                  ) : null}
                </button>
              </div>
            );
          })}
          {confirmOverlay}
        </div>
      </Shell>
    );
  }

  const dungeon = dungeonById(progress.dungeonId);
  const legal = new Set(legalNextRoomIds(progress));
  const visited = new Set(progress.visitedRoomIds);

  return (
    <Shell
      horizontal={horizontal}
      onClose={() => {
        if (progress && progress.visitedRoomIds.length === 0) {
          dispatch({ type: 'leaveDungeon', playerId });
        }
        onClose();
      }}
      onStepBack={stepBack}
    >
      <div className="relative flex min-h-0 min-w-0 flex-1">
        {/*
          Card art and overlay share one viewBox, so the map stays aligned at any
          size and simply letterboxes into whatever space is available.
        */}
        <svg
          className="min-h-0 w-full min-w-0 flex-1"
          viewBox={`0 0 ${String(CARD_W)} ${String(CARD_H)}`}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <clipPath id={cardClipId}>
              <rect width={CARD_W} height={CARD_H} rx="26" ry="26" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${cardClipId})`}>
            <image
              href={assetUrl(dungeon.image)}
              x="0"
              y="0"
              width={CARD_W}
              height={CARD_SCAN_H}
            />

            {dungeon.rooms.map((room) => {
              const wasVisited = visited.has(room.id);
              const isCurrent = wasVisited && room.id === progress.roomId;
              const isLegal = legal.has(room.id);
              const box = room.rect;
              return (
                <rect
                  key={room.id}
                  x={box.x}
                  y={box.y}
                  width={box.w}
                  height={box.h}
                  rx="1.5"
                  fill={
                    isCurrent
                      ? '#fcd34d'
                      : isLegal
                        ? 'var(--dungeon-choice-color, var(--color-neon))'
                        : wasVisited
                          ? 'var(--color-void)'
                          : 'transparent'
                  }
                  fillOpacity={
                    isCurrent ? 0.28 : isLegal ? 0.26 : wasVisited ? 0.35 : 0
                  }
                  stroke={
                    isCurrent
                      ? '#fde68a'
                      : isLegal
                        ? 'var(--dungeon-choice-color, var(--color-neon))'
                        : 'transparent'
                  }
                  strokeWidth="3"
                  className={
                    isLegal
                      ? 'cursor-pointer outline-none focus-visible:stroke-[6px]'
                      : undefined
                  }
                  role={isLegal ? 'button' : undefined}
                  tabIndex={isLegal ? 0 : undefined}
                  aria-label={
                    isLegal
                      ? t('dungeon.ventureTo', {
                          room: room.name,
                          effect: room.effect,
                        })
                      : undefined
                  }
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={
                    isLegal
                      ? () =>
                          dispatch({
                            type: 'advanceDungeon',
                            playerId,
                            roomId: room.id,
                          })
                      : undefined
                  }
                  onKeyDown={
                    isLegal
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            dispatch({
                              type: 'advanceDungeon',
                              playerId,
                              roomId: room.id,
                            });
                          }
                        }
                      : undefined
                  }
                />
              );
            })}
          </g>
        </svg>
        {confirmOverlay}
      </div>
    </Shell>
  );
}

function Shell({
  horizontal,
  onClose,
  onStepBack,
  children,
}: {
  horizontal: boolean;
  onClose: () => void;
  onStepBack?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <section className={cx('flex h-full min-h-0 w-full gap-2', horizontal ? 'flex-row' : 'flex-col')}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
      <div className={cx('flex shrink-0 justify-end gap-2', horizontal && 'flex-col')}>
        {onStepBack ? (
          <ControlButton label={t('dungeon.undoRoom')} onClick={onStepBack}>
            <Undo2 size={18} aria-hidden />
          </ControlButton>
        ) : null}
        <ControlButton label={t('dungeon.closeDungeon')} onClick={onClose}>
          <X size={18} aria-hidden />
        </ControlButton>
      </div>
    </section>
  );
}

function ControlButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-muted/25 bg-void/85 text-muted transition hover:border-muted/45 hover:text-ink"
    >
      {children}
    </button>
  );
}
