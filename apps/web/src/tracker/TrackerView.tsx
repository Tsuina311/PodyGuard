import { useTableShare } from '../table-view/useTableShare';
import type { ControllerSession } from '../table-view/EventTrackerSession';
import { TableShareControls } from '../table-view/TableShareControls';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { createPortal } from 'react-dom';
import {
  Award,
  ArrowUpDown,
  BookOpen,
  CircleHelp,
  Building2,
  Coins,
  Crosshair,
  Check,
  Crown,
  Delete,
  Dices,
  Eye,
  Gauge,
  Minus,
  MessageSquare,
  Moon,
  MoreHorizontal,
  LayoutDashboard,
  LayoutGrid,
  Nut,
  LogOut,
  Pause,
  Play,
  Plus,
  Radiation,
  Shield,
  Shuffle,
  Sparkles,
  Skull,
  SlidersHorizontal,
  Star,
  Sun,
  Ticket,
  Trophy,
  Undo2,
  UserX,
  X,
  Zap,
} from 'lucide-react';
import {
  OFFICIAL_COMMANDER_CHALLENGES,
  treacheryIdentityById,
  usesCommanderRules,
  usesCommanderDamage,
  type ChallengeDetectionMode,
  type ChallengePack,
  type CommanderSelection,
  type GameMode,
  type PublicTreacheryIdentity,
  type RulesFormat,
  resolveRulesFormat,
} from '@podyguard/shared';
import {
  applyTrackerAction,
  commanderById,
  createTracker,
  defaultCommanders,
  elapsedMs,
  emptySecondaryCounters,
  HIT_LIMIT,
  POISON_LIMIT,
  pickFirstPlayer,
  primaryCommanderId,
  STARTING_LIFE,
  startingLifeForMode,
  teamForPlayer,
  commanderOpponents,
  treacheryLeaderId,
  uniqueCompletedDungeonCount,
  worstCommanderDamage,
  type Commander,
  type TrackerSeed,
  type TrackerAction,
  type TrackerPlayer,
  type TrackerState,
  type SecondaryCounter,
} from './engine';
import { DUNGEON_COUNT, preloadDungeonArt } from './dungeons';
import {
  randomPlayerId,
  randomTwoHeadedTeam,
  schemeById,
  shuffleSchemeIds,
} from './archenemy';
import {
  randomEmperorTeams,
  randomEmperors,
  seatEmperorTeam,
} from './emperor';
import {
  randomStarOrder,
  swapStarSeats,
} from './star';
import { AllyArrows, allySeatPairs } from './ally-arrows';
import { dealAssassinContracts } from './assassin';
import { dealTreacheryIdentities } from './treachery';
import { planFirstPlayerReveal, type RevealHop } from './first-player-reveal';
import { DungeonTracker } from './DungeonTracker';
import { DiceToolsSheet } from './DiceToolsSheet';
import { ModeRulesSheet } from './ModeRulesSheet';
import { MagicRulesPanel } from './rules-assistant/RulesAssistantFrame';
import { SchemeSheet } from './SchemeSheet';
import { AssassinTargetsSheet } from './AssassinTargetsSheet';
import { TreacheryRolesSheet } from './TreacheryRolesSheet';
import {
  boardFrameClass,
  inBoardOverlayClass,
  trackerOverlayClass,
} from './board-frame';
import { commanderDamageChipState } from './commander-damage-chip';
import {
  clearSeatLifeFlash,
  fadeSeatLifeFlash,
  noteSeatLifeFlash,
  type SeatLifeFlash,
} from './life-flash';
import {
  duelBoardFrameClass,
  duelBoardLayouts,
  duelClockFaceClass,
  duelPlayerSheetTurnClass,
  duelSeatClass,
  duelSeatFaceClass,
  duelSeatPlaceClass,
  seatGridClass,
  seatFacesAway,
  type DuelBoardLayout,
} from './seat-layout';
import {
  boardGridStackClass,
  commanderDamageChipPaddingClass,
  commanderSheetClass,
  lifeTapGlyph,
  matchDialStackClass,
  matchMenuBodyClass,
  seatSpotlightClass,
  tabletCounterBadgeClass,
  tabletDialClass,
  tabletDungeonButtonClass,
  tabletLifeGlyphClass,
  tabletMenuButtonClass,
  tabletMenuButtonLargeClass,
  tabletMenuGridClass,
  tabletMenuStackButtonClass,
  tabletSeatIconClass,
  tabletSeatRailClass,
} from './tracker-layout';
import { useLandscape } from './orientation';
import { SEAT_CONTROLS_HIDE_MS } from './use-idle-dismiss';
import { useWakeLock } from './wake-lock';
import { useTrackerFullscreen } from './fullscreen';
import {
  detectAutomaticChallenges,
  detectedConfirmation,
} from './challenges';
import i18n from '../i18n';
import { assetUrl } from '../asset-url';
import { forgetActiveMatch } from '../active-match';
import { readStored, removeStored, writeStored } from '../device-storage';
import { useFeedback } from '../feedback/FeedbackContext';
import { seatColor } from '../match-config';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DungeonIcon } from '../ui/DungeonIcon';
import { PortalIcon } from '../ui/PortalIcon';
import { RingIcon } from '../ui/RingIcon';
import { ThemeToggle } from '../ui/ThemeToggle';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { cx } from '../ui/cx';

type Props = {
  controller?: ControllerSession;
  eventContext?: { joinCode: string; token: string };
  storageKey: string;
  players: TrackerSeed[];
  /** When false, ignore stored snapshots so a reload is always a new game. */
  persist?: boolean;
  /**
   * Hands the screen back once the pod is done with it. A game that has been
   * called freezes the board, so without this the tracker would be a room with
   * no door.
   */
  onFinish: (winnerId: string, durationSeconds: number) => Promise<void>;
  /**
   * Direct play: start another game with the same mode using the seats as they
   * stand now (after any rearrange). Hosted event pods leave this unset.
   */
  onReplay?: (seats: Array<{
    name: string;
    commanders: CommanderSelection[];
  }>) => void | Promise<void>;
  /**
   * After a replay, confirm the physical table before revealing the first
   * player — seats often stay put while the phone's order drifted.
   */
  promptRearrange?: boolean;
  /** Opens match setup so commanders can be cleared or swapped before kickoff. */
  onEditSetup?: () => void;
  /** Optional navigation for local setup, hidden once the board is running. */
  setupNavigation?: ReactNode;
  /** Leaves the screen without ending or clearing the current game. */
  onQuit: () => void;
  /**
   * Host-as-player: switch back to the host desk without leaving the match.
   * Shown in the match menu so it never covers the board.
   */
  onOpenDesk?: () => void;
  /** Saved event seats stay reachable without covering the life counters. */
  playerControls?: ReactNode;
  /** Only this saved event seat may be cleared when abandoning setup. */
  resumePath?: string;
  /**
   * Event pods requeue after a called game. Local casual play just leaves home —
   * there was never a queue to return to.
   */
  requeueOnFinish?: boolean;
  finishLabel?: string;
  challengeProgress?: Record<
    string,
    { points: number; completedChallengeIds: string[] }
  >;
  onChallengeComplete?: (
    challengeId: string,
    participantId: string,
    source: ChallengeDetectionMode,
    confirmed?: boolean,
  ) => Promise<boolean>;
  challengePack?: ChallengePack;
  gameMode?: GameMode;
  rulesFormat?: RulesFormat | null;
  /** Treachery's public Leader replaces the normal random starting seat. */
  startingPlayerId?: string;
  onCheckRole?: () => void;
  /**
   * True while the caller is showing that player their own identity card over
   * the board, so the phone can be turned upright for it.
   */
  roleCheckOpen?: boolean;
  revealedIdentities?: Record<string, PublicTreacheryIdentity>;
  /**
   * Deals the Treachery identities here and passes the tracker around, for a
   * pod playing on one device with no server to hand each player their own.
   */
  dealTreachery?: boolean;
};

/*
  Fixed to the dynamic viewport so mobile browser chrome cannot push the last
  card out of reach. A two-player board is flush to the safe area so the two
  halves meet. Larger pods keep a gutter.
*/
function boardScreenClass(bottom: 'tight' | 'roomy' | 'flush' = 'tight'): string {
  const inset =
    bottom === 'flush'
      ? 'pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]'
      : cx(
          'pt-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]',
          bottom === 'roomy'
            ? 'pb-[max(1.25rem,env(safe-area-inset-bottom))]'
            : 'pb-[max(0.5rem,env(safe-area-inset-bottom))]',
        );
  return cx(
    'bg-deep-space fixed z-40 flex touch-manipulation flex-col overflow-hidden',
    inset,
    boardFrameClass(),
  );
}
/**
 * Pre-game setup screens: content on the left, actions in a right-hand column
 * in landscape (stacked under the content in portrait) so Confirm never falls
 * off the viewport and wide setups are not crushed. Cancel returns home.
 */
function PreGameScreen({
  children,
  actions,
  navigation,
  contentClassName = 'max-w-lg',
  onCancel,
  fill = false,
}: {
  children: ReactNode;
  actions?: ReactNode;
  navigation?: ReactNode;
  contentClassName?: string;
  onCancel?: () => void;
  /** The body is a board that must fill the space above the actions. */
  fill?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <section className={boardScreenClass('roomy')}>
      {navigation ? <div className="mx-auto w-full max-w-3xl shrink-0 pb-2">{navigation}</div> : null}
      <div
        className={cx(
          'flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row landscape:justify-center landscape:gap-6 landscape:px-4',
          fill ? 'landscape:items-stretch' : 'landscape:items-center',
        )}
      >
        <div
          className={cx(
            'min-h-0 flex-1 overflow-y-auto overscroll-contain',
            fill
              ? 'flex flex-col'
              : 'landscape:flex-none landscape:max-h-full',
          )}
        >
          <div
            className={cx(
              'mx-auto flex w-full flex-col py-1',
              fill ? 'h-full min-h-0 flex-1' : 'min-h-full justify-center',
              contentClassName,
            )}
          >
            {children}
          </div>
        </div>
        {actions || onCancel ? (
          <div className="mx-auto flex w-full max-w-xs shrink-0 flex-col gap-3 pb-2 [&>button]:w-full landscape:mx-0 landscape:w-52 landscape:max-w-none landscape:self-center landscape:pb-0">
            {actions}
            {onCancel ? (
              <Button variant="glass" onClick={onCancel}>
                <LogOut size={16} aria-hidden />
                {t('common.cancel')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/*
  Every control sits on top of commander art, so it needs its own plate. A
  translucent wash lets the picture bleed through and costs the icons their
  contrast, so these stay near-opaque and mix the accent into the base colour
  instead of layering a tint over it. Both read correctly in either theme.
*/
const plate = 'bg-void/85';

/*
  A designation a seat is holding is worth more than an accent: the icon fills
  with gold rather than only changing colour, which reads as lit up from across
  the table. It also frees the top line of the card, since a crown that glows
  under the thumb says the same thing a monarch badge did.
*/
const plateGold =
  'bg-[color-mix(in_oklab,var(--color-warning)_18%,var(--color-void))]';
const gilded =
  'border-warning/60 text-warning [&>svg]:fill-warning/35 shadow-[0_0_14px_-4px_var(--color-warning)]';

/* Art shows through more than text can survive on its own. */
const onArt = '[text-shadow:0_2px_14px_var(--color-void)]';

/*
  The draw for the starting seat. Lifting the lit card above its neighbours
  keeps the glow from being clipped by the card drawn next to it, and the seat
  grows a touch as it settles so the landing is felt as well as seen.
*/
const spotlightCard = seatSpotlightClass();
const spotlightSweep = 'shadow-[0_0_0_3px_var(--color-neon),0_0_34px_-2px_var(--color-neon)]';
const spotlightLanded: Record<'flash' | 'hold', string> = {
  flash: 'first-player-flash scale-[1.02]',
  hold: 'first-player-hold scale-[1.02]',
};

/*
  The edge alone loses to commander art, so the whole seat lights up: a neon
  wash over the picture, under the controls, which is what makes the draw
  readable from the far side of the table.
*/
const spotlightWash =
  'pointer-events-none absolute inset-0 z-[5] rounded-xl bg-[radial-gradient(circle_at_50%_45%,color-mix(in_oklab,var(--color-neon)_34%,transparent),transparent_72%)]';

/*
  A knocked-out seat swaps its commander for the dagger-through-skull Vampiric
  Tutor art (Eternal Masters, Raymond Swanland), so a dead player reads as dead
  from across the table rather than only by the card being dimmed.
*/
const ELIMINATED_ART =
  'https://cards.scryfall.io/art_crop/front/e/7/e7e778ce-3f1e-4626-8f55-bba03970d91a.jpg?1783937590';

/**
 * Bottom seats slide toward the empty centre cell. The nudge is a share of the
 * seat's own width so a dial-sized gap (~5.5rem) stays open on every phone —
 * a fixed rem that looked right on a Pixel closed the gap on an SE.
 */
const bottomSeatNudge =
  'landscape:translate-x-[clamp(0rem,calc((100%-5.5rem)/2),7rem)]';
const bottomSeatNudgeLeft =
  'landscape:-translate-x-[clamp(0rem,calc((100%-5.5rem)/2),7rem)]';

/**
 * Where a seat lands on the board. Star keeps the circular table order so each
 * seat sits beside its two allies (empty bottom-centre holds the match dial):
 *
 *   4  0  1
 *   3  .  2
 *
 * Other five-player modes keep a simple fill with the fifth seat on the bottom
 * right, and nudge the bottom pair in toward the dial.
 */
function seatPlacementClass(
  count: number,
  index: number,
  layout: 'default' | 'star' = 'default',
  horizontal?: boolean,
): string {
  if (horizontal === false) return '';
  if (horizontal === true) {
    return seatPlacementClass(count, index, layout).replaceAll('landscape:', '');
  }
  if (layout === 'star' && count === 5) {
    switch (index) {
      case 0:
        return 'landscape:col-start-2 landscape:row-start-1';
      case 1:
        return 'landscape:col-start-3 landscape:row-start-1';
      case 2:
        return cx(
          'landscape:col-start-3 landscape:row-start-2',
          bottomSeatNudgeLeft,
        );
      case 3:
        return cx(
          'landscape:col-start-1 landscape:row-start-2',
          bottomSeatNudge,
        );
      case 4:
        return 'landscape:col-start-1 landscape:row-start-1';
      default:
        return '';
    }
  }
  if (count === 5 && index === 3) {
    return bottomSeatNudge;
  }
  if (count === 5 && index === 4) {
    return cx('landscape:col-start-3', bottomSeatNudgeLeft);
  }
  return '';
}

/**
 * Where the dial sits. Even pods: true screen centre. Odd pods (5+) leave an
 * empty cell on the board — park the dial there instead of on a life total.
 */
function clockPositionClass(count: number, horizontal?: boolean): string {
  if (count % 2 === 1 && count >= 5) {
    if (horizontal !== undefined) return horizontal ? 'top-[62%] left-1/2' : 'top-1/2 left-1/2';
    return 'top-1/2 left-1/2 landscape:top-[62%]';
  }
  return 'top-1/2 left-1/2';
}

const starPositionClasses = [
  'top-0 left-1/2 -translate-x-1/2',
  'top-[30%] right-0',
  'bottom-0 right-[12%]',
  'bottom-0 left-[12%]',
  'top-[30%] left-0',
] as const;

/*
  The skull has no element until a seat is actually knocked out, so it is
  fetched up front and the swap never waits on the network. The reference
  outlives the effect because a decoded bitmap belongs to its image element,
  and a throwaway object lets the browser drop bitmap and cache entry at once.
*/
let warmEliminatedArt: HTMLImageElement | null = null;

function usePreloadedEliminatedArt(): void {
  useEffect(() => {
    preloadDungeonArt();
    if (warmEliminatedArt) {
      return;
    }
    const image = new Image();
    image.src = ELIMINATED_ART;
    warmEliminatedArt = image;
    void image.decode().catch(() => undefined);
  }, []);
}

export function TrackerView({
  controller,
  eventContext,
  storageKey,
  players,
  persist = true,
  onFinish,
  onReplay,
  promptRearrange = false,
  onEditSetup,
  setupNavigation,
  onQuit,
  onOpenDesk,
  playerControls,
  resumePath,
  requeueOnFinish = true,
  finishLabel: customFinishLabel,
  challengeProgress = {},
  onChallengeComplete,
  challengePack = OFFICIAL_COMMANDER_CHALLENGES,
  gameMode = 'commander',
  rulesFormat: rulesFormatProp = null,
  startingPlayerId,
  onCheckRole,
  roleCheckOpen = false,
  revealedIdentities = {},
  dealTreachery = false,
}: Props) {
  const { t } = useTranslation();
  const finishLabel = customFinishLabel ?? t(requeueOnFinish ? 'tracker.doneRequeue' : 'tracker.leave');
  const rulesFormat = resolveRulesFormat(gameMode, rulesFormatProp);
  const initial = useMemo<TrackerHistory>(
    () => controller?.initialHistory ?? ({
      present: restore(
        storageKey,
        players,
        persist,
        startingLifeForMode(gameMode, rulesFormat),
        gameMode,
        rulesFormat,
      ),
      past: [],
    }),
    [storageKey, players, persist, gameMode, rulesFormat, controller?.initialHistory],
  );
  const [{ present: state, past }, dispatch] = useReducer(
    reduceHistory,
    initial,
  );
  useEffect(() => { controller?.onHistory({ present: state, past }); }, [state, past, controller?.onHistory]);
  /*
    Consecutive life taps on one seat accumulate into a single flash under
    that total. Another seat's taps do not clear it. Any other tracker action
    clears every flash. After 5s of quiet on that seat it fades out.
  */
  const lifeDeltaTimers = useRef<Map<string, number>>(new Map());
  function clearLifeDeltaTimer(playerId: string) {
    const timer = lifeDeltaTimers.current.get(playerId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      lifeDeltaTimers.current.delete(playerId);
    }
  }
  function clearAllLifeDeltaTimers() {
    for (const timer of lifeDeltaTimers.current.values()) {
      window.clearTimeout(timer);
    }
    lifeDeltaTimers.current.clear();
  }
  function dismissLifeDelta(playerId: string, immediate = false) {
    clearLifeDeltaTimer(playerId);
    if (immediate) {
      setLifeDeltas((current) => clearSeatLifeFlash(current, playerId));
      return;
    }
    setLifeDeltas((current) => fadeSeatLifeFlash(current, playerId));
    const timer = window.setTimeout(() => {
      lifeDeltaTimers.current.delete(playerId);
      setLifeDeltas((current) => clearSeatLifeFlash(current, playerId));
    }, 300);
    lifeDeltaTimers.current.set(playerId, timer);
  }
  function dismissAllLifeDeltas() {
    clearAllLifeDeltaTimers();
    setLifeDeltas({});
  }
  function send(message: Msg) {
    if (controller && !controller.canEdit()) return;
    if (message.type === 'action' && message.action.type === 'life') {
      const { playerId, delta } = message.action;
      setLifeDeltas((current) => noteSeatLifeFlash(current, playerId, delta));
      clearLifeDeltaTimer(playerId);
      const timer = window.setTimeout(() => {
        dismissLifeDelta(playerId);
      }, 5000);
      lifeDeltaTimers.current.set(playerId, timer);
    } else {
      dismissAllLifeDeltas();
    }
    dispatch(message);
  }
  useEffect(() => () => clearAllLifeDeltaTimers(), []);
  const [dungeonPlayerId, setDungeonPlayerId] = useState<string | null>(null);
  const [commanderPlayerId, setCommanderPlayerId] = useState<string | null>(
    null,
  );
  const [counterPlayerId, setCounterPlayerId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(false);
  const controlsHideTimer = useRef<number | null>(null);
  const [diceToolsOpen, setDiceToolsOpen] = useState<
    false | 'coin' | 'dice'
  >(false);
  const [challengesOpen, setChallengesOpen] = useState(false);
  const [resultHidden, setResultHidden] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [needsRearrange, setNeedsRearrange] = useState(promptRearrange);
  const [boardLayout, setBoardLayout] = useState<DuelBoardLayout>(() => {
    if (!persist) {
      return 'wide';
    }
    return readStored(`${storageKey}:board-layout`) === 'portrait'
      ? 'portrait'
      : 'wide';
  });
  useEffect(() => {
    if (!persist) {
      return;
    }
    writeStored(`${storageKey}:board-layout`, boardLayout);
  }, [boardLayout, persist, storageKey]);
  const [pregameSwapId, setPregameSwapId] = useState<string | null>(null);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [challengeNotice, setChallengeNotice] = useState<string | null>(null);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [challengeSaving, setChallengeSaving] = useState(0);
  const [publicIdentityPlayerId, setPublicIdentityPlayerId] = useState<
    string | null
  >(null);
  const [confirmationDismissed, setConfirmationDismissed] = useState(false);
  const [selectedAllies, setSelectedAllies] = useState<string[]>([]);
  const [selectedArchenemy, setSelectedArchenemy] = useState<string | null>(
    null,
  );
  const [selectedEmperorTeam, setSelectedEmperorTeam] = useState<string[]>([]);
  const [selectedEmperors, setSelectedEmperors] = useState<
    [string | null, string | null]
  >([null, null]);
  const [starOrder, setStarOrder] = useState(() =>
    state.players.map((player) => player.id),
  );
  const [selectedStarPlayer, setSelectedStarPlayer] = useState<string | null>(
    null,
  );
  const [assassinTargetsOpen, setAssassinTargetsOpen] = useState(false);
  const [assassinVictimId, setAssassinVictimId] = useState<string | null>(null);
  const [treacheryRolesOpen, setTreacheryRolesOpen] = useState(false);
  const [schemeOpen, setSchemeOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [magicRulesOpen, setMagicRulesOpen] = useState(false);
  const [lifeDeltas, setLifeDeltas] = useState<Record<string, SeatLifeFlash>>(
    {},
  );
  const [lifeEntry, setLifeEntry] = useState<{
    playerId: string;
    sign: 1 | -1;
  } | null>(null);
  const attemptedChallenges = useRef(new Set<string>());
  const landscape = useLandscape();
  const boardLive = Boolean(state.firstPlayerId);
  useWakeLock(true);
  useTrackerFullscreen(boardLive);
  const tableShare = useTableShare(storageKey, state, eventContext, controller?.viewUrl);
  const duelBoard = state.players.length === 2;
  const screenClass = boardScreenClass(duelBoard ? 'flush' : 'tight');
  usePreloadedEliminatedArt();
  const elapsed = useMatchClock(state);
  const spotlight = useFirstPlayerSpotlight(state, past.length);
  const winner = state.players.find((row) => row.id === state.winnerId) ?? null;
  const spotlightIds = new Set(
    spotlight.playerId
      ? state.teamMode === 'emperor'
        ? [spotlight.playerId]
        : teamForPlayer(state, spotlight.playerId).map((player) => player.id)
      : [],
  );
  const winnerIds = new Set(
    winner ? teamForPlayer(state, winner.id).map((player) => player.id) : [],
  );
  const confirmation = detectedConfirmation(state, challengePack);
  const commanderRules = usesCommanderRules(gameMode, rulesFormat);
  const commanderDamageRules = usesCommanderDamage(gameMode, rulesFormat);
  const archenemyBoard =
    gameMode === 'archenemy-commander' &&
    state.teamMode === 'archenemy-commander';
  const emperorBoard = gameMode === 'emperor' && state.teamMode === 'emperor';
  const starBoard = gameMode === 'star' && state.starOrder.length === 5;
  const seatLayout = starBoard ? 'star' : 'default';
  const sharedLifeBoard =
    state.teamMode === 'two-headed-giant' ||
    state.teamMode === 'archenemy-commander';
  const allyPairs = useMemo(
    () => allySeatPairs(state, gameMode),
    [state, gameMode],
  );
  const boardRef = useRef<HTMLDivElement>(null);
  const currentScheme = state.currentSchemeId
    ? schemeById(state.currentSchemeId)
    : undefined;
  const assassinVictim = state.players.find(
    (player) => player.id === assassinVictimId,
  );
  const deviceTreachery = gameMode === 'treachery' && dealTreachery;
  const leaderId =
    gameMode === 'treachery'
      ? startingPlayerId ?? treacheryLeaderId(state)
      : null;
  const firstSeatId = startingPlayerId ?? leaderId ?? undefined;
  /*
    Identities the table has already seen: from the server for a hosted pod, and
    from this device for a pod that dealt its own.
  */
  const publicIdentities = useMemo(() => {
    const merged: Record<string, PublicTreacheryIdentity> = {
      ...revealedIdentities,
    };
    for (const playerId of state.treacheryUnveiled ?? []) {
      const identity = treacheryIdentityById(
        state.treacheryIdentities?.[playerId] ?? -1,
      );
      if (identity) {
        merged[playerId] = {
          id: identity.id,
          name: identity.name,
          role: identity.role,
          image: identity.image,
        };
      }
    }
    return merged;
  }, [revealedIdentities, state.treacheryIdentities, state.treacheryUnveiled]);

  useEffect(() => {
    if (!commanderRules || !onChallengeComplete) {
      return;
    }
    for (const detected of detectAutomaticChallenges(state, challengePack)) {
      const key = `${detected.participantId}:${detected.challenge.id}`;
      const completed =
        challengeProgress?.[detected.participantId]?.completedChallengeIds.includes(
          detected.challenge.id,
        ) ?? false;
      if (completed || attemptedChallenges.current.has(key)) {
        continue;
      }
      attemptedChallenges.current.add(key);
      setChallengeSaving((count) => count + 1);
      void onChallengeComplete(
        detected.challenge.id,
        detected.participantId,
        'automatic',
      )
        .then((created) => {
          if (created) {
            setChallengeNotice(`${detected.challenge.name} completed`);
          }
        })
        .catch((caught: unknown) => {
          attemptedChallenges.current.delete(key);
          setChallengeError(
            caught instanceof Error
              ? caught.message
              : t('common.errors.saveChallenge'),
          );
        })
        .finally(() => setChallengeSaving((count) => Math.max(0, count - 1)));
    }
  }, [challengePack, challengeProgress, commanderRules, onChallengeComplete, state, t]);

  useEffect(() => {
    if (!challengeNotice) {
      return;
    }
    const timer = window.setTimeout(() => setChallengeNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [challengeNotice]);

  /*
    Calling the game closes whatever sheet called it, so the result lands on the
    board it describes rather than behind a menu.
  */
  useEffect(() => {
    if (!state.winnerId) {
      setResultHidden(false);
      setConfirmationDismissed(false);
      return;
    }
    setMenuOpen(false);
    setControlsVisible(false);
    setDiceToolsOpen(false);
    setChallengesOpen(false);
    setCommanderPlayerId(null);
    setCounterPlayerId(null);
    setDungeonPlayerId(null);
    setSchemeOpen(false);
  }, [state.winnerId]);

  function clearControlsHideTimer() {
    if (controlsHideTimer.current !== null) {
      window.clearTimeout(controlsHideTimer.current);
      controlsHideTimer.current = null;
    }
  }

  function hideSeatControls() {
    clearControlsHideTimer();
    setControlsVisible(false);
  }

  function revealSeatControls() {
    setControlsVisible(true);
    clearControlsHideTimer();
    controlsHideTimer.current = window.setTimeout(() => {
      setControlsVisible(false);
      controlsHideTimer.current = null;
    }, SEAT_CONTROLS_HIDE_MS);
  }

  /** Opens commander damage and freezes dial chrome until the sheet closes. */
  function openCommanderSheet(playerId: string) {
    clearControlsHideTimer();
    setCommanderPlayerId(playerId);
  }

  /** Closes commander damage and puts the dial chrome away with it. */
  function closeCommanderSheet() {
    setCommanderPlayerId(null);
    hideSeatControls();
  }

  useEffect(() => () => clearControlsHideTimer(), []);

  /*
    The snapshot is dropped on the way out: the next game at this table is a new
    one, and a finished board restored from storage would be frozen from its
    first frame.
  */
  async function finish() {
    if (!state.winnerId || finishing || replaying || (controller && !controller.canEdit())) {
      return;
    }
    setFinishing(true);
    setFinishError(null);
    try {
      await onFinish(state.winnerId, Math.floor(elapsed / 1000));
      removeStored(storageKey);
    } catch (caught) {
      setFinishError(
        caught instanceof Error ? caught.message : t('common.errors.submitResult'),
      );
      setFinishing(false);
    }
  }

  async function replay() {
    if (!onReplay || replaying || finishing) {
      return;
    }
    setReplaying(true);
    setFinishError(null);
    try {
      await onReplay(
        state.players.map((player) => ({
          name: player.name,
          commanders: player.commanders
            .map(commanderSelectionFromTracker)
            .filter((row): row is CommanderSelection => row !== null),
        })),
      );
      removeStored(storageKey);
    } catch (caught) {
      setFinishError(
        caught instanceof Error ? caught.message : t('common.errors.startGame'),
      );
      setReplaying(false);
    }
  }

  /** Abandon setup and leave the tracker; drop any half-built snapshot. */
  function leaveSetup() {
    removeStored(storageKey);
    forgetActiveMatch(resumePath);
    onQuit();
  }

  useEffect(() => {
    if (controller) return;
    if (!persist) {
      removeStored(storageKey);
      return;
    }
    writeStored(storageKey, JSON.stringify(state));
  }, [state, persist, storageKey, controller]);
  const dungeonPlayer =
    state.players.find((row) => row.id === dungeonPlayerId) ?? null;
  const commanderPlayer =
    state.players.find((row) => row.id === commanderPlayerId) ?? null;
  const counterPlayer =
    state.players.find((row) => row.id === counterPlayerId) ?? null;

  /*
    While the dial menu (or any full-screen sheet) is open, life taps must not
    land. Also swallow clicks for a beat after close — otherwise the same tap
    that dismisses the sheet can change a total underneath.
  */
  const lifeBlockedByOverlay =
    menuOpen ||
    Boolean(diceToolsOpen) ||
    magicRulesOpen ||
    challengesOpen ||
    schemeOpen ||
    rulesOpen ||
    Boolean(lifeEntry) ||
    Boolean(dungeonPlayer) ||
    Boolean(commanderPlayer) ||
    Boolean(counterPlayer) ||
    assassinTargetsOpen ||
    Boolean(assassinVictimId) ||
    treacheryRolesOpen ||
    roleCheckOpen;
  const [lifeClickGuard, setLifeClickGuard] = useState(false);
  const lifeOverlayWasOpen = useRef(false);
  // Close the overlay -> tap-guard transition before paint. A passive effect
  // briefly enabled the buttons before disabling them again, so a fast tap
  // could begin on an enabled button and be discarded on pointer-up.
  useLayoutEffect(() => {
    if (lifeBlockedByOverlay) {
      lifeOverlayWasOpen.current = true;
      setLifeClickGuard(false);
      return;
    }
    if (!lifeOverlayWasOpen.current) {
      return;
    }
    lifeOverlayWasOpen.current = false;
    setLifeClickGuard(true);
    const timer = window.setTimeout(() => {
      setLifeClickGuard(false);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [lifeBlockedByOverlay]);
  const lifeDisabled =
    Boolean(state.winnerId) || lifeBlockedByOverlay || lifeClickGuard;

  useEffect(() => {
    if (
      !dungeonPlayer &&
      !commanderPlayer &&
      !counterPlayer &&
      !menuOpen &&
      !challengesOpen &&
      !schemeOpen &&
      !rulesOpen &&
      !magicRulesOpen &&
      !assassinTargetsOpen &&
      !assassinVictimId &&
      !treacheryRolesOpen &&
      !lifeEntry
    ) {
      return;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDungeonPlayerId(null);
        if (commanderPlayer) {
          closeCommanderSheet();
        }
        setCounterPlayerId(null);
        setMenuOpen(false);
        setChallengesOpen(false);
        setSchemeOpen(false);
        setRulesOpen(false);
        setMagicRulesOpen(false);
        setAssassinTargetsOpen(false);
        setAssassinVictimId(null);
        setTreacheryRolesOpen(false);
        setLifeEntry(null);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [
    challengesOpen,
    assassinTargetsOpen,
    assassinVictimId,
    commanderPlayer,
    counterPlayer,
    dungeonPlayer,
    menuOpen,
    rulesOpen,
    magicRulesOpen,
    schemeOpen,
    treacheryRolesOpen,
    lifeEntry,
  ]);

  const rulesSheet = rulesOpen
    ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('tracker.gameRules')}
          className={trackerOverlayClass(
            'z-[70] items-center justify-center bg-void/70 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] backdrop-blur-md',
          )}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setRulesOpen(false);
            }
          }}
        >
          <ModeRulesSheet
            gameMode={gameMode}
            rulesFormat={rulesFormat}
            onClose={() => setRulesOpen(false)}
          />
        </div>,
        document.body,
      )
    : null;
  const layoutChoices = duelBoardLayouts(state.players.length);
  const activeBoardLayout = layoutChoices.includes(boardLayout)
    ? boardLayout
    : 'wide';
  const podLandscape = !duelBoard && activeBoardLayout === 'wide';
  const podTurned = !duelBoard && podLandscape !== landscape;
  const lifeEntryPlayerIndex = lifeEntry
    ? state.players.findIndex((player) => player.id === lifeEntry.playerId)
    : -1;

  function podPlayerTurnClass(playerId: string): string {
    const index = state.players.findIndex(player => player.id === playerId);
    return podLandscape && index >= 0 && seatFacesAway(
      state.players.length, index, seatLayout,
      { archenemy: archenemyBoard, archenemyId: state.archenemyId, playerId },
    ) ? 'rotate-180' : '';
  }

  // Portaled sheets need the board turn as well as the player's facing.
  function podPlayerViewportTurnClass(playerId: string): string {
    const facingAway = podPlayerTurnClass(playerId) === 'rotate-180';
    return podTurned
      ? duelPlayerSheetTurnClass('wide', facingAway ? 0 : 1, true)
      : podPlayerTurnClass(playerId);
  }

  const dungeonTurn = dungeonPlayer
    ? duelBoard
      ? duelPlayerSheetTurnClass(
          activeBoardLayout,
          state.players.findIndex((player) => player.id === dungeonPlayer.id),
          !landscape,
        )
      : podPlayerViewportTurnClass(dungeonPlayer.id)
    : '';
  const dungeonSideways = dungeonTurn.includes('h-[100dvw]');

  if (
    gameMode === 'assassin' &&
    Object.keys(state.assassinTargets).length === 0
  ) {
    return (
      <>
        <PreGameScreen navigation={setupNavigation}
          onCancel={leaveSetup}
          actions={
            <>
              <Button variant="glass" onClick={() => setRulesOpen(true)}>
                <BookOpen size={16} aria-hidden />
                {t('tracker.readRules')}
              </Button>
              <Button
                variant="neon"
                onClick={() =>
                  send({
                    type: 'action',
                    action: {
                      type: 'assassinContracts',
                      order: dealAssassinContracts(
                        state.players.map((player) => player.id),
                      ),
                    },
                  })
                }
              >
                <Shuffle size={16} aria-hidden />
                {t('tracker.dealContracts')}
              </Button>
            </>
          }
        >
          <div className="text-center">
            <Crosshair size={34} aria-hidden className="text-danger mx-auto mb-3" />
            <h2 className="font-display mb-2 text-2xl font-bold">
              {t('tracker.dealContractsTitle')}
            </h2>
            <p className="text-muted text-sm">
              {t('tracker.dealContractsHint')}
            </p>
          </div>
        </PreGameScreen>
        {rulesSheet}
      </>
    );
  }

  if (gameMode === 'assassin' && !state.assassinContractsReady) {
    return (
      <PreGameScreen navigation={setupNavigation} onCancel={leaveSetup} contentClassName="max-w-2xl">
        <AssassinTargetsSheet
          players={state.players}
          targets={state.assassinTargets}
          scores={state.assassinScores}
          requireAllReviewed
          onReady={() =>
            send({ type: 'action', action: { type: 'assassinReady' } })
          }
          onClose={() => undefined}
        />
      </PreGameScreen>
    );
  }

  if (deviceTreachery && Object.keys(state.treacheryRoles).length === 0) {
    return (
      <>
        <PreGameScreen navigation={setupNavigation}
          onCancel={leaveSetup}
          actions={
            <>
              <Button variant="glass" onClick={() => setRulesOpen(true)}>
                <BookOpen size={16} aria-hidden />
                {t('tracker.readRules')}
              </Button>
              <Button
                variant="neon"
                onClick={() =>
                  send({
                    type: 'action',
                    action: {
                      type: 'treacheryIdentities',
                      deal: dealTreacheryIdentities(
                        state.players.map((player) => player.id),
                      ),
                    },
                  })
                }
              >
                <Shuffle size={16} aria-hidden />
                {t('tracker.dealIdentities')}
              </Button>
            </>
          }
        >
          <div className="text-center">
            <Shield size={34} aria-hidden className="text-plasma mx-auto mb-3" />
            <h2 className="font-display mb-2 text-2xl font-bold">
              {t('tracker.dealIdentitiesTitle')}
            </h2>
            <p className="text-muted text-sm">
              {t('tracker.dealIdentitiesHint')}
            </p>
          </div>
        </PreGameScreen>
        {rulesSheet}
      </>
    );
  }

  if (deviceTreachery && !state.treacheryRolesReady) {
    return (
      <PreGameScreen navigation={setupNavigation} onCancel={leaveSetup} contentClassName="max-w-2xl">
        <TreacheryRolesSheet
          players={state.players}
          roles={state.treacheryRoles}
          identities={state.treacheryIdentities}
          unveiled={state.treacheryUnveiled}
          requireAllReviewed
          onReady={() =>
            send({ type: 'action', action: { type: 'treacheryReady' } })
          }
          onClose={() => undefined}
        />
      </PreGameScreen>
    );
  }

  if (
    gameMode === 'star' &&
    state.players.length === 5 &&
    state.starOrder.length === 0
  ) {
    return (
      <>
        <PreGameScreen navigation={setupNavigation}
          onCancel={leaveSetup}
          contentClassName="max-w-xl"
          actions={
            <>
              <p className="text-muted hidden text-center text-sm landscape:block">
                {t('tracker.starPositionsHint')}
              </p>
              <Button
                variant="glass"
                onClick={() => {
                  setStarOrder(
                    randomStarOrder(
                      state.players.map((player) => player.id),
                    ),
                  );
                  setSelectedStarPlayer(null);
                }}
              >
                <Shuffle size={16} aria-hidden />
                {t('tracker.randomPositions')}
              </Button>
              <Button variant="glass" onClick={() => setRulesOpen(true)}>
                <BookOpen size={16} aria-hidden />
                {t('tracker.readRules')}
              </Button>
              <Button
                variant="neon"
                onClick={() =>
                  send({
                    type: 'action',
                    action: { type: 'starSeats', order: starOrder },
                  })
                }
              >
                {t('tracker.confirmPositions')}
              </Button>
            </>
          }
        >
          <h2 className="font-display mb-2 text-center text-2xl font-bold">
            {t('tracker.chooseStarPositions')}
          </h2>
          <p className="text-muted mb-3 text-center text-sm landscape:hidden">
            {t('tracker.starPositionsHint')}
          </p>
          <div className="relative mx-auto aspect-square w-full max-w-[min(22rem,70dvh)] landscape:max-w-[min(24rem,78dvh)]">
            <svg
              aria-hidden
              viewBox="0 0 100 100"
              className="text-neon/30 absolute inset-[12%] h-[76%] w-[76%]"
            >
              <polygon
                points="50,3 79,94 3,37 97,37 21,94"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
            {starOrder.map((playerId, index) => {
              return (
                <button
                  key={playerId}
                  type="button"
                  onClick={() => {
                    if (!selectedStarPlayer) {
                      setSelectedStarPlayer(playerId);
                    } else if (selectedStarPlayer === playerId) {
                      setSelectedStarPlayer(null);
                    } else {
                      setStarOrder((current) =>
                        swapStarSeats(
                          current,
                          selectedStarPlayer,
                          playerId,
                        ),
                      );
                      setSelectedStarPlayer(null);
                    }
                  }}
                  className={cx(
                    'absolute z-10 flex h-14 w-24 items-center justify-center rounded-xl border px-2 text-center text-xs font-semibold shadow-lg transition',
                    starPositionClasses[index],
                    selectedStarPlayer === playerId
                      ? 'border-warning bg-warning/20 text-warning'
                      : 'border-neon/40 bg-void/95 text-ink',
                  )}
                >
                  <span
                    className="size-5 shrink-0 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
                    style={{
                      backgroundColor: playerColor(state.players, playerId),
                    }}
                    aria-label={t('tracker.seatN', {
                      n: playerSeatIndex(state.players, playerId) + 1,
                    })}
                  />
                </button>
              );
            })}
            <p className="text-muted absolute top-1/2 left-1/2 w-24 -translate-x-1/2 -translate-y-1/2 text-center text-[0.65rem] font-semibold tracking-wide uppercase whitespace-pre-line">
              {t('tracker.adjacentPlayersAlly')}
            </p>
          </div>
        </PreGameScreen>
        {rulesSheet}
      </>
    );
  }

  if (gameMode === 'emperor' && state.players.length === 6 && !state.teams) {
    const otherTeam = state.players.filter(
      (player) => !selectedEmperorTeam.includes(player.id),
    );
    const teamsReady = selectedEmperorTeam.length === 3;
    const teams: [string[], string[]] = [
      selectedEmperorTeam,
      otherTeam.map((player) => player.id),
    ];
    const emperorsReady =
      teamsReady &&
      selectedEmperors.every(
        (emperorId, index) =>
          emperorId !== null && Boolean(teams[index]?.includes(emperorId)),
      );
    const setEmperor = (teamIndex: 0 | 1, playerId: string) => {
      setSelectedEmperors((current) => {
        const next: [string | null, string | null] = [...current];
        next[teamIndex] = playerId;
        return next;
      });
    };
    return (
      <>
        <PreGameScreen navigation={setupNavigation}
          onCancel={leaveSetup}
          contentClassName="max-w-2xl"
          actions={
            teamsReady ? (
              <>
                <Button
                  variant="glass"
                  onClick={() => setSelectedEmperors(randomEmperors(teams))}
                >
                  <Crown size={16} aria-hidden />
                  {t('tracker.randomEmperors')}
                </Button>
                <Button variant="glass" onClick={() => setRulesOpen(true)}>
                  <BookOpen size={16} aria-hidden />
                  {t('tracker.readRules')}
                </Button>
                <Button
                  variant="neon"
                  disabled={!emperorsReady}
                  onClick={() => {
                    if (!selectedEmperors[0] || !selectedEmperors[1]) {
                      return;
                    }
                    send({
                      type: 'action',
                      action: {
                        type: 'teams',
                        mode: 'emperor',
                        teams: [
                          seatEmperorTeam(teams[0], selectedEmperors[0]),
                          seatEmperorTeam(teams[1], selectedEmperors[1]),
                        ],
                        emperorIds: [
                          selectedEmperors[0],
                          selectedEmperors[1],
                        ],
                      },
                    });
                  }}
                >
                  {t('tracker.confirmTeams')}
                </Button>
              </>
            ) : (
              <Button variant="glass" onClick={() => setRulesOpen(true)}>
                <BookOpen size={16} aria-hidden />
                {t('tracker.readRules')}
              </Button>
            )
          }
        >
          <h2 className="font-display mb-2 text-center text-2xl font-bold">
            {t('tracker.buildEmperorTeams')}
          </h2>
          <p className="text-muted mb-4 text-center text-sm">
            {t('tracker.chooseTeamA')}
          </p>
          <div className="mb-3 grid grid-cols-3 gap-2">
            {state.players.map((player, index) => {
              const teamA = selectedEmperorTeam.includes(player.id);
              return (
                <button
                  key={player.id}
                  type="button"
                  disabled={!teamA && selectedEmperorTeam.length >= 3}
                  onClick={() => {
                    setSelectedEmperorTeam((current) =>
                      current.includes(player.id)
                        ? current.filter((id) => id !== player.id)
                        : [...current, player.id],
                    );
                    setSelectedEmperors([null, null]);
                  }}
                  className={cx(
                    'rounded-xl border p-3 text-center text-sm font-semibold transition',
                    teamA
                      ? 'border-neon bg-neon/15 text-neon'
                      : teamsReady
                        ? 'border-warning bg-warning/15 text-warning'
                        : 'border-muted/25 bg-void/70 text-ink',
                  )}
                >
                  <SeatLabel index={player.colorIndex} name={player.name} />
                </button>
              );
            })}
          </div>
          <div className="mb-4 flex flex-wrap justify-center gap-2">
            <Button
              size="sm"
              variant="glass"
              onClick={() => {
                const [teamA] = randomEmperorTeams(
                  state.players.map((player) => player.id),
                );
                setSelectedEmperorTeam(teamA);
                setSelectedEmperors([null, null]);
              }}
            >
              <Shuffle size={15} aria-hidden />
              {t('tracker.randomTeams')}
            </Button>
            <Button
              size="sm"
              variant="glass"
              disabled={selectedEmperorTeam.length === 0}
              onClick={() => {
                setSelectedEmperorTeam([]);
                setSelectedEmperors([null, null]);
              }}
            >
              {t('tracker.resetTeams')}
            </Button>
          </div>
          {teamsReady ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {teams.map((team, teamIndex) => (
                <fieldset
                  key={teamIndex}
                  className="border-muted/20 rounded-xl border p-3"
                >
                  <legend className="text-muted px-1 text-xs font-bold tracking-wide uppercase">
                    {t('tracker.teamEmperor', {
                      team: teamIndex === 0 ? 'A' : 'B',
                    })}
                  </legend>
                  <div className="grid grid-cols-3 gap-2">
                    {team.map((playerId) => {
                      const seat = state.players.find(
                        (player) => player.id === playerId,
                      );
                      return (
                        <button
                          key={playerId}
                          type="button"
                          onClick={() =>
                            setEmperor(teamIndex as 0 | 1, playerId)
                          }
                          className={cx(
                            'rounded-lg border p-2 text-xs font-semibold transition',
                            selectedEmperors[teamIndex] === playerId
                              ? 'border-warning bg-warning/15 text-warning'
                              : 'border-muted/25 bg-void/70 text-ink',
                          )}
                        >
                          <SeatLabel
                            index={
                              seat?.colorIndex ??
                              playerSeatIndex(state.players, playerId)
                            }
                            name={seat?.name ?? playerId}
                          />
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          ) : null}
        </PreGameScreen>
        {rulesSheet}
      </>
    );
  }

  if (
    gameMode === 'archenemy-commander' &&
    state.players.length === 4 &&
    !state.teams
  ) {
    return (
      <>
        <PreGameScreen navigation={setupNavigation}
          onCancel={leaveSetup}
          actions={
            <>
              <Button variant="glass" onClick={() => setRulesOpen(true)}>
                <BookOpen size={16} aria-hidden />
                {t('tracker.readRules')}
              </Button>
              <Button
                variant="glass"
                onClick={() =>
                  setSelectedArchenemy(
                    randomPlayerId(state.players.map((player) => player.id)) ??
                      null,
                  )
                }
              >
                <Shuffle size={16} aria-hidden />
                {t('common.random')}
              </Button>
              <Button
                variant="neon"
                disabled={!selectedArchenemy}
                onClick={() => {
                  if (!selectedArchenemy) {
                    return;
                  }
                  send({
                    type: 'action',
                    action: {
                      type: 'teams',
                      mode: 'archenemy-commander',
                      teams: [
                        [selectedArchenemy],
                        state.players
                          .filter((player) => player.id !== selectedArchenemy)
                          .map((player) => player.id),
                      ],
                      schemeOrder: shuffleSchemeIds(),
                    },
                  });
                }}
              >
                {t('tracker.confirmArchenemy')}
              </Button>
            </>
          }
        >
          <h2 className="font-display mb-2 text-center text-2xl font-bold">
            {t('tracker.chooseArchenemy')}
          </h2>
          <p className="text-muted mb-5 text-center text-sm">
            {t('tracker.chooseArchenemyHint')}
          </p>
          <div className="grid grid-cols-2 gap-3">
            {state.players.map((player, index) => (
              <button
                key={player.id}
                type="button"
                onClick={() => setSelectedArchenemy(player.id)}
                className={cx(
                  'rounded-xl border p-4 text-center font-semibold transition',
                  selectedArchenemy === player.id
                    ? 'border-warning bg-warning/15 text-warning'
                    : 'border-muted/25 bg-void/70 text-ink',
                )}
              >
                <SeatLabel index={player.colorIndex} name={player.name} />
              </button>
            ))}
          </div>
        </PreGameScreen>
        {rulesSheet}
      </>
    );
  }

  if (
    gameMode === 'two-headed-giant' &&
    state.players.length === 4 &&
    !state.teams
  ) {
    const remaining = state.players.filter(
      (player) => !selectedAllies.includes(player.id),
    );
    const teamsReady = selectedAllies.length === 2;
    return (
      <>
        <PreGameScreen navigation={setupNavigation}
          onCancel={leaveSetup}
          actions={
            <>
              <Button variant="glass" onClick={() => setRulesOpen(true)}>
                <BookOpen size={16} aria-hidden />
                {t('tracker.readRules')}
              </Button>
              <Button
                variant="glass"
                onClick={() =>
                  setSelectedAllies(
                    randomTwoHeadedTeam(
                      state.players.map((player) => player.id),
                    ),
                  )
                }
              >
                <Shuffle size={16} aria-hidden />
                {t('common.random')}
              </Button>
              <Button
                variant="glass"
                disabled={selectedAllies.length === 0}
                onClick={() => setSelectedAllies([])}
              >
                {t('common.reset')}
              </Button>
              <Button
                variant="neon"
                disabled={!teamsReady}
                onClick={() =>
                  send({
                    type: 'action',
                    action: {
                      type: 'teams',
                      teams: [
                        selectedAllies,
                        remaining.map((player) => player.id),
                      ],
                    },
                  })
                }
              >
                {t('tracker.confirmTeams')}
              </Button>
            </>
          }
        >
          <h2 className="font-display mb-2 text-center text-2xl font-bold">
            {t('tracker.chooseAllies')}
          </h2>
          <p className="text-muted mb-5 text-center text-sm">
            {t('tracker.chooseAlliesHint')}
          </p>
          <div className="mb-5 grid grid-cols-2 gap-3">
            {state.players.map((player, index) => {
              const ally = selectedAllies.includes(player.id);
              return (
                <button
                  key={player.id}
                  type="button"
                  disabled={!ally && selectedAllies.length >= 2}
                  onClick={() =>
                    setSelectedAllies((current) =>
                      current.includes(player.id)
                        ? current.filter((id) => id !== player.id)
                        : [...current, player.id],
                    )
                  }
                  className={cx(
                    'rounded-xl border p-4 text-center font-semibold transition',
                    ally
                      ? 'border-neon bg-neon/15 text-neon'
                      : teamsReady
                        ? 'border-warning bg-warning/15 text-warning'
                        : 'border-muted/25 bg-void/70 text-ink',
                  )}
                >
                  <SeatLabel index={player.colorIndex} name={player.name} />
                </button>
              );
            })}
          </div>
          {teamsReady ? (
            <p className="text-muted text-center text-sm">
              <span className="text-neon">
                {selectedAllies
                  .map((id) => state.players.find((row) => row.id === id)?.name)
                  .join(' & ')}
              </span>{' '}
              {t('common.versus')}{' '}
              <span className="text-warning">
                {remaining.map((player) => player.name).join(' & ')}
              </span>
            </p>
          ) : null}
        </PreGameScreen>
        {rulesSheet}
      </>
    );
  }

  if (!state.firstPlayerId) {
    if (needsRearrange) {
      return (
        <>
          <PreGameScreen navigation={setupNavigation}
            fill
            contentClassName="max-w-none w-full"
            onCancel={leaveSetup}
            actions={
              <>
                {onEditSetup ? (
                  <Button
                    variant="glass"
                    size="lg"
                    className="h-14 landscape:h-12"
                    onClick={onEditSetup}
                  >
                    {t('tracker.editSetup')}
                  </Button>
                ) : null}
                <Button
                  variant="neon"
                  size="lg"
                  className="h-14 landscape:h-12"
                  onClick={() => {
                    setPregameSwapId(null);
                    setNeedsRearrange(false);
                  }}
                >
                  {t('tracker.seatsLookGood')}
                </Button>
              </>
            }
          >
            <div className="mb-3 shrink-0 text-center">
              <h2 className="font-display mb-1 text-2xl font-bold">
                {t('tracker.confirmSeatOrder')}
              </h2>
              <p className="text-muted text-sm">
                {t('tracker.confirmSeatOrderHint')}
              </p>
            </div>
            <div className="flex min-h-0 w-full flex-1 flex-col">
              <SeatPickBoard
                players={state.players}
                seatLayout={seatLayout}
                archenemyBoard={archenemyBoard}
                archenemyId={state.archenemyId}
                boardLayout={activeBoardLayout}
                showNames
                selectedIds={
                  pregameSwapId ? new Set([pregameSwapId]) : undefined
                }
                onSelect={(seatId) => {
                  if (!pregameSwapId) {
                    setPregameSwapId(seatId);
                    return;
                  }
                  if (pregameSwapId === seatId) {
                    setPregameSwapId(null);
                    return;
                  }
                  const order = swapStarSeats(
                    state.players.map((player) => player.id),
                    pregameSwapId,
                    seatId,
                  );
                  send({
                    type: 'action',
                    action: { type: 'reorderPlayers', order },
                  });
                  setPregameSwapId(null);
                }}
              />
            </div>
          </PreGameScreen>
          {rulesSheet}
        </>
      );
    }
    return (
      <>
        <PreGameScreen navigation={setupNavigation}
          onCancel={leaveSetup}
          actions={
            <>
              <Button
                variant="glass"
                size="lg"
                className="h-16 min-w-40 text-xl landscape:h-12 landscape:min-w-0 landscape:text-base"
                onClick={() => setRulesOpen(true)}
              >
                <BookOpen size={20} aria-hidden />
                {t('tracker.readRules')}
              </Button>
              <Button
                variant="neon"
                size="lg"
                className="h-16 min-w-48 text-xl landscape:h-12 landscape:min-w-0 landscape:text-base"
                disabled={gameMode === 'treachery' && !firstSeatId}
                onClick={() => send({ type: 'first', playerId: firstSeatId })}
              >
                {gameMode === 'treachery' && !firstSeatId
                  ? t('tracker.loadingRoles')
                  : t('tracker.revealStartingPlayer')}
              </Button>
            </>
          }
        >
          <div className="text-center">
            <h2 className="font-display mb-2 text-2xl font-bold">
              {t('tracker.readyToBegin')}
            </h2>
            <p className="text-muted text-sm">
              {t('tracker.readyToBeginHint')}
            </p>
          </div>
          {playerControls ? <div className="mt-4">{playerControls}</div> : null}
        </PreGameScreen>
        {rulesSheet}
      </>
    );
  }

  return (
    /*
      A running game owns the viewport: the screen is exactly one phone tall and
      never scrolls, so the cards divide the full height.
    */
    <section
      className={cx(screenClass, podTurned && 'tracker-board--turned')}
      data-tracker-orientation={duelBoard ? undefined : podLandscape ? 'landscape' : 'portrait'}
    >
      {/* auto-rows-fr splits the leftover height evenly between the seats. */}
      <div
        ref={boardRef}
        data-board-layout={activeBoardLayout}
        className={cx(
          boardGridStackClass(),
          'grid min-h-0 flex-1 auto-rows-fr',
          duelBoard ? 'gap-0' : 'gap-2',
          duelBoardFrameClass(activeBoardLayout),
          archenemyBoard
            ? podLandscape ? 'grid-cols-3' : 'grid-cols-1'
            : seatGridClass(state.players.length, activeBoardLayout),
        )}
      >
        {state.players.map((player, index) => {
          // 4-seat: players 2 & 3 swap the pair/quad rails; all four center the pair.
          // Chrome stays inside the seat flip so far-side players can read it.
          const fourSeatBoard = state.players.length === 4;
          const swapSeatChrome =
            fourSeatBoard && (index === 1 || index === 2);
          return (
          <article
            key={player.id}
            data-seat-id={player.id}
            className={cx(
              // Size container so life totals scale to THIS seat, not the phone
              // viewport (vh broke under CSS force-rotate and on tall Androids).
              'relative flex h-full min-h-0 flex-col overflow-hidden transition-transform duration-200 [container-type:size]',
              duelBoard ? duelSeatPlaceClass(activeBoardLayout, index) : '',
              duelBoard
                ? 'rounded-none border-0 p-0'
                : 'border-muted/20 rounded-xl border p-2',
              duelSeatClass(activeBoardLayout),
              player.eliminated ? 'opacity-50' : 'bg-ink/[0.03]',
              archenemyBoard &&
                player.id === state.archenemyId &&
                podLandscape && 'col-span-3',
              seatPlacementClass(state.players.length, index, seatLayout, duelBoard ? undefined : podLandscape),
              // Shared life floats above the grid; seats pass taps through to it
              // except on chrome, which stacks above so designations still work.
              sharedLifeBoard && 'pointer-events-none z-20',
              spotlightIds.has(player.id) && spotlightCard,
              spotlightIds.has(player.id) &&
                (spotlight.phase === 'sweep'
                  ? spotlightSweep
                  : spotlightLanded[spotlight.phase]),
            )}
          >
            <div
              className={cx(
                '[container-type:size]',
                duelBoard ? duelSeatFaceClass(
                  activeBoardLayout,
                  index,
                  duelBoard && !landscape,
                ) : 'absolute inset-0',
                podPlayerTurnClass(player.id),
              )}
            >
            <CommanderArt
              commanders={player.commanders}
              eliminated={player.eliminated}
            />
            {!commanderRules && !duelBoard ? (
              <div className="pointer-events-none absolute inset-x-9 top-2 z-20 text-center tablet:inset-x-20 tablet:top-3">
                <PlayerNameBadge name={player.name} />
              </div>
            ) : null}
            {spotlightIds.has(player.id) ? (
              <span aria-hidden className={spotlightWash} />
            ) : null}
            {emperorBoard && state.emperorIds.includes(player.id) ? (
              <span className="absolute top-2 right-2 z-20">
                <Badge tone="crown" title={t('tracker.emperorRange')}>
                  <Star size={12} aria-hidden />
                  <span className="sr-only">{t('tracker.emperor')}</span>
                </Badge>
              </span>
            ) : null}
            {leaderId === player.id ? (
              <span className="absolute top-2 right-2 z-20">
                <Badge tone="crown" title={t('tracker.leader')}>
                  <Star size={12} aria-hidden />
                  <span className="sr-only">{t('tracker.leader')}</span>
                </Badge>
              </span>
            ) : null}
            {gameMode === 'assassin' ? (
              <span className="absolute top-2 left-2 z-20">
                <Badge
                  tone="dev"
                  title={t('tracker.marks', {
                    count: state.assassinScores[player.id] ?? 0,
                  })}
                >
                  <Crosshair size={12} aria-hidden />
                  <span aria-hidden className="text-[0.65rem] font-semibold tabular-nums">
                    {state.assassinScores[player.id] ?? 0}
                  </span>
                  <span className="sr-only">
                    {t('tracker.marks', {
                      count: state.assassinScores[player.id] ?? 0,
                    })}
                  </span>
                </Badge>
              </span>
            ) : null}
            {/*
              Life hit targets fill the whole seat. Chrome sits above and keeps
              its own taps; hidden icons use pointer-events-none so life still
              receives presses underneath.
            */}
            {!sharedLifeBoard ? (
              <LifeRow
                life={player.life}
                flash={lifeDeltas[player.id]?.amount ?? null}
                flashFading={lifeDeltas[player.id]?.fading ?? false}
                color={seatColor(player.colorIndex)}
                disabled={lifeDisabled}
                onStep={(delta) =>
                  send({
                    type: 'action',
                    action: { type: 'life', playerId: player.id, delta },
                  })
                }
                onEnter={(sign) =>
                  setLifeEntry({ playerId: player.id, sign })
                }
              />
            ) : null}

              <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-end gap-2 px-9 py-0.5 tablet:px-20">
                <span className="pointer-events-auto flex shrink-0 flex-wrap justify-end gap-1">
                  {emperorBoard && !state.emperorIds.includes(player.id) ? (
                    <Badge tone="idle" title={t('tracker.generalRange')}>
                      <span className="sr-only">{t('tracker.general')}</span>
                      G
                    </Badge>
                  ) : null}
                  {publicIdentities[player.id] ? (
                    <button
                      type="button"
                      className="border-warning/50 bg-warning/15 text-warning rounded-full border px-2 py-0.5 text-[0.65rem] font-bold"
                      onClick={() => setPublicIdentityPlayerId(player.id)}
                    >
                      {publicIdentities[player.id]?.name}
                    </button>
                  ) : null}
                  {winnerIds.has(player.id) ? (
                    <Badge tone="live">{t('tracker.winner')}</Badge>
                  ) : null}
                </span>
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-1.5 py-0.5 tablet:px-20 tablet:py-2">
                <span className="flex w-full min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <CounterBadges
                    player={player}
                    hidePoison={sharedLifeBoard}
                    hideTax={!commanderRules}
                  />
                </span>
              </div>

              <div
                className={cx(
                  'pointer-events-none absolute inset-y-0 z-20 flex flex-col items-center overflow-y-auto py-0.5 transition-[width,gap] duration-200 motion-reduce:transition-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
                  controlsVisible ? 'seat-quick-controls' : 'w-9 gap-1',
                  tabletSeatRailClass(),
                  swapSeatChrome ? 'right-0' : 'left-0',
                  fourSeatBoard && 'justify-center',
                )}
              >
                <IconButton
                  title={t('tracker.openCounters', { name: player.name })}
                  disabled={Boolean(state.winnerId)}
                  revealed={controlsVisible}
                  onClick={() => setCounterPlayerId(player.id)}
                >
                  <SlidersHorizontal size={18} aria-hidden />
                </IconButton>
                {!sharedLifeBoard && commanderDamageRules ? (
                  <CommanderDamageChip
                    state={state}
                    player={player}
                    disabled={Boolean(state.winnerId)}
                    revealed={controlsVisible}
                    onOpen={() => openCommanderSheet(player.id)}
                  />
                ) : null}
              </div>

              <div
                className={cx(
                  'pointer-events-none absolute inset-y-0 z-20 flex flex-col items-center overflow-y-auto py-0.5 transition-[width,gap] duration-200 motion-reduce:transition-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
                  controlsVisible ? 'seat-quick-controls' : 'w-9 gap-1',
                  tabletSeatRailClass(),
                  swapSeatChrome ? 'left-0' : 'right-0',
                )}
              >
                <IconButton
                  title={
                    player.id === state.monarchId
                      ? t('tracker.isMonarch', { name: player.name })
                      : t('tracker.makeMonarch', { name: player.name })
                  }
                  active={player.id === state.monarchId}
                  revealed={controlsVisible}
                  disabled={Boolean(state.winnerId)}
                  onClick={() =>
                    send({
                      type: 'action',
                      action: { type: 'monarch', playerId: player.id },
                    })
                  }
                >
                  <Crown size={18} aria-hidden />
                </IconButton>
                <DungeonButton
                  name={player.name}
                  completed={uniqueCompletedDungeonCount(
                    state.completedDungeons?.[player.id],
                  )}
                  started={Boolean(state.dungeons[player.id]?.visitedRoomIds.length)}
                  active={player.id === state.initiativeId}
                  revealed={controlsVisible}
                  disabled={Boolean(state.winnerId)}
                  onClick={() => setDungeonPlayerId(player.id)}
                />
                <IconButton
                  title={t('tracker.enduringStory', {
                    name: player.name,
                    has: t(
                      player.enduringStory ? 'tracker.has' : 'tracker.doesNotHave',
                    ),
                  })}
                  active={player.enduringStory}
                  revealed={controlsVisible}
                  disabled={Boolean(state.winnerId)}
                  onClick={() =>
                    send({
                      type: 'action',
                      action: {
                        type: 'designation',
                        playerId: player.id,
                        designation: 'enduringStory',
                        value: !player.enduringStory,
                      },
                    })
                  }
                >
                  <BookOpen size={18} aria-hidden />
                </IconButton>
                <IconButton
                  title={t('tracker.cityBlessing', {
                    name: player.name,
                    has: t(
                      player.cityBlessing ? 'tracker.has' : 'tracker.doesNotHave',
                    ),
                  })}
                  active={player.cityBlessing}
                  revealed={controlsVisible}
                  disabled={Boolean(state.winnerId)}
                  onClick={() =>
                    send({
                      type: 'action',
                      action: {
                        type: 'designation',
                        playerId: player.id,
                        designation: 'cityBlessing',
                        value: !player.cityBlessing,
                      },
                    })
                  }
                >
                  <Building2 size={18} aria-hidden />
                </IconButton>
              </div>
            {player.pendingLoss ? (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={t('tracker.didLose', { name: player.name })}
                className="bg-void/90 pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 overflow-auto rounded-xl p-4 text-center backdrop-blur-sm"
              >
                <p className="font-display text-base font-semibold">
                  {lossPrompt(player, state, t)}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      if (gameMode === 'assassin') {
                        setAssassinVictimId(player.id);
                        return;
                      }
                      send({
                        type: 'action',
                        action: { type: 'confirmLoss', playerId: player.id },
                      });
                    }}
                  >
                    {t('tracker.yesTheyLost')}
                  </Button>
                  <Button
                    size="sm"
                    variant="glass"
                    onClick={() =>
                      send({
                        type: 'action',
                        action: { type: 'declineLoss', playerId: player.id },
                      })
                    }
                  >
                    {t('tracker.noStillIn')}
                  </Button>
                </div>
              </div>
            ) : null}
            </div>
            {!commanderRules && duelBoard ? (
              <div className={cx(
                // Anchor to the physical seat, outside its rotating inner face.
                'pointer-events-none absolute z-20 w-max max-w-[calc(100%-4rem)] text-center',
                activeBoardLayout === 'portrait'
                  ? index === 0
                    ? 'top-7 left-1/2 -translate-x-1/2 rotate-180'
                    : 'bottom-7 left-1/2 -translate-x-1/2'
                  : !landscape
                    ? index === 0
                      ? 'top-1/2 right-7 translate-x-1/2 -translate-y-1/2 -rotate-90'
                      : 'top-1/2 left-7 -translate-x-1/2 -translate-y-1/2 rotate-90'
                    : 'bottom-7 left-1/2 -translate-x-1/2',
              )}>
                <PlayerNameBadge name={player.name} />
              </div>
            ) : null}
          </article>
          );
        })}
        {duelBoard && !commanderRules ? (
          <div
            aria-hidden
            className={cx(
              'pointer-events-none absolute z-10',
              activeBoardLayout === 'portrait'
                ? 'inset-x-0 top-1/2 h-0 -translate-y-1/2'
                : 'inset-y-0 left-1/2 w-0 -translate-x-1/2',
              'shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-ink)_32%,transparent),0_0_22px_3px_color-mix(in_oklab,var(--color-ink)_22%,transparent)]',
            )}
          />
        ) : null}
        <AllyArrows
          pairs={allyPairs}
          containerRef={boardRef}
          layoutKey={`${activeBoardLayout}:${landscape ? 'l' : 'p'}:${String(state.players.length)}`}
        />
        {/*
          A team's life reads like a single seat's: + above the total and −
          below it. It floats over the row rather than living in a card, so it
          is measured against the grid instead of the screen or it drifts down
          onto the seat controls.
        */}
        {sharedLifeBoard && state.teams
          ? state.teams.map((team, index) => {
              const first = state.players.find(
                (player) => player.id === team[0],
              );
              if (!first) {
                return null;
              }
              return (
                <div
                  key={team.join(':')}
                  className={cx(
                    'pointer-events-none absolute inset-x-2 z-10 flex h-[min(36%,12rem)] flex-col items-stretch gap-1 [container-type:size]',
                    // Span the team row (archenemy’s full-width seat included).
                    // Stay clear of the match dial on the seam.
                    index === 0
                      ? 'top-[6%] bottom-auto'
                      : 'top-auto bottom-[6%]',
                  )}
                >
                  <LifeRow
                    life={first.life}
                    flash={lifeDeltas[first.id]?.amount ?? null}
                    flashFading={lifeDeltas[first.id]?.fading ?? false}
                    compact
                    colors={team.map((id) =>
                      playerColor(state.players, id),
                    )}
                    disabled={lifeDisabled}
                    onStep={(delta) =>
                      send({
                        type: 'action',
                        action: {
                          type: 'life',
                          playerId: first.id,
                          delta,
                        },
                      })
                    }
                    onEnter={(sign) =>
                      setLifeEntry({ playerId: first.id, sign })
                    }
                  />
                  {/*
                    Shared poison and commander damage sit under the life total.
                    Poison only appears when the side has any; it sits to the
                    left and nudges the damage chip off centre.
                  */}
                  <div className="pointer-events-none absolute inset-x-10 bottom-0 z-20 flex items-center justify-center gap-3">
                    <div className="pointer-events-auto flex items-center gap-3">
                      <CounterBadges
                        player={first}
                        onlyPoison
                      />
                      {commanderDamageRules ? (
                        <CommanderDamageChip
                          state={state}
                          player={first}
                          disabled={Boolean(state.winnerId)}
                          revealed={controlsVisible}
                          onOpen={() => openCommanderSheet(first.id)}
                        />
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })
          : null}
      </div>
      {/*
        The dial sits at the screen centre so every seat can reach it. Odd pods
        (5+) leave an empty board cell — the dial parks there instead. Before
        kickoff it is a Start control: the draw has landed, the clock has not.
      */}
      {spotlight.kickoffReady ? (
        <button
          type="button"
          aria-label={t('tracker.start')}
          onClick={() =>
            send({ type: 'action', action: { type: 'begin' } })
          }
          className={cx(
            'bg-action text-void hover:brightness-95 z-30 flex min-h-16 min-w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full px-6 font-display text-lg font-bold shadow-[0_10px_30px_-8px_var(--color-void)] transition tablet:min-h-20 tablet:min-w-36 tablet:text-2xl',
            matchDialStackClass(),
            clockPositionClass(state.players.length, duelBoard ? undefined : podLandscape),
            duelClockFaceClass(duelBoard && activeBoardLayout === 'wide' && !landscape),
          )}
        >
          {t('tracker.start')}
        </button>
      ) : (
      <button
        type="button"
        title={
          controlsVisible ? t('tracker.matchMenu') : t('tracker.showControls')
        }
        aria-label={
          controlsVisible
            ? `${t('tracker.matchMenuElapsed', { clock: formatClock(elapsed) })}${state.pausedAt ? t('tracker.matchMenuPaused') : ''}${state.dayNight ? t('tracker.matchMenuDayNight', { phase: t(state.dayNight === 'day' ? 'tracker.day' : 'tracker.night') }) : ''}`
            : t('tracker.showControlsElapsed', { clock: formatClock(elapsed) })
        }
        aria-expanded={controlsVisible}
        onClick={() => {
          if (controlsVisible) {
            clearControlsHideTimer();
            setControlsVisible(false);
            setMenuOpen(true);
            return;
          }
          revealSeatControls();
        }}
        className={cx(
          plate,
          'hover:border-neon/50 z-30 flex size-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-full border font-mono shadow-[0_10px_30px_-8px_var(--color-void)] transition',
          tabletDialClass(),
          matchDialStackClass(),
          clockPositionClass(state.players.length, duelBoard ? undefined : podLandscape),
          duelClockFaceClass(duelBoard && activeBoardLayout === 'wide' && !landscape),
          state.pausedAt ? 'text-warning border-warning/50' : 'text-ink',
          state.pausedAt ? '' : dayNightRing(state.dayNight),
        )}
      >
        {/*
          Day and night are table-wide but had nowhere to show, since the menu
          that sets them is shut most of the game. The dial carries it instead:
          a sun or a moon washed in behind the digits, dim enough to read the
          time straight through. A negative layer keeps it above the plate and
          below the numbers.
        */}
        {state.dayNight ? (
          <span
            aria-hidden
            className="absolute inset-0 -z-10 flex items-center justify-center"
          >
            {state.dayNight === 'day' ? (
              <Sun
                size={46}
                className="text-warning/45 fill-warning/25"
                strokeWidth={1.5}
              />
            ) : (
              <Moon
                size={42}
                className="text-beam/50 fill-beam/30"
                strokeWidth={1.5}
              />
            )}
          </span>
        ) : null}
        <span className="absolute inset-0 flex items-center justify-center text-sm leading-none font-bold tabular-nums tablet:text-2xl">
          {formatClock(elapsed)}
        </span>
        <span aria-hidden className="absolute bottom-1.5 left-1/2 -translate-x-1/2 tablet:bottom-3">
          {state.pausedAt ? (
            <Pause size={11} />
          ) : (
            <MoreHorizontal size={12} className="text-muted" />
          )}
        </span>
      </button>
      )}
      {schemeOpen && currentScheme ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={currentScheme.name}
          className="bg-void/95 fixed inset-0 z-[75] flex items-center justify-center p-3 backdrop-blur-sm"
        >
          <SchemeSheet
            currentSchemeId={state.currentSchemeId}
            activeSchemeIds={state.activeSchemeIds}
            pastSchemeIds={state.pastSchemeIds}
            remaining={state.schemeOrder.length}
            disabled={Boolean(state.winnerId)}
            onNext={() =>
              send({ type: 'action', action: { type: 'scheme' } })
            }
            onAbandon={(schemeId) =>
              send({
                type: 'action',
                action: { type: 'abandonScheme', schemeId },
              })
            }
            onClose={() => setSchemeOpen(false)}
          />
        </div>
      ) : null}
      {lifeEntry
        ? createPortal(
            <LifeAmountPad
              sign={lifeEntry.sign}
              turnClass={
                duelBoard
                  ? duelPlayerSheetTurnClass(activeBoardLayout, lifeEntryPlayerIndex, false)
                  : podPlayerViewportTurnClass(lifeEntry.playerId)
              }
              playerName={state.players[lifeEntryPlayerIndex]?.name ?? 'player'}
              onConfirm={(amount) => {
                send({
                  type: 'action',
                  action: {
                    type: 'life',
                    playerId: lifeEntry.playerId,
                    delta: lifeEntry.sign * amount,
                  },
                });
                setLifeEntry(null);
              }}
              onClose={() => setLifeEntry(null)}
            />,
            document.body,
          )
        : null}
      {/*
        Commander / counter sheets stay inside the board shell (not portaled)
        so they share the board's rectangle.
      */}
      {commanderDamageRules
        ? state.players.map((seat) => {
            const open = commanderPlayerId === seat.id;
            return (
              <div
                key={seat.id}
                role="dialog"
                aria-modal={open}
                aria-hidden={!open}
                inert={!open}
                aria-label={t('tracker.commanderDamageOn', { name: seat.name })}
                className={commanderSheetClass(
                  open,
                  inBoardOverlayClass(
                    'z-50 bg-void/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] backdrop-blur-sm',
                    podPlayerTurnClass(seat.id),
                  ),
                )}
                onClick={(event) => {
                  if (open && event.target === event.currentTarget) {
                    closeCommanderSheet();
                  }
                }}
              >
                <div className="flex h-full w-full min-h-0">
                  <CommanderSheet
                    state={state}
                    player={seat}
                    disabled={Boolean(state.winnerId)}
                    dispatch={(action) => send({ type: 'action', action })}
                    onClose={closeCommanderSheet}
                  />
                </div>
              </div>
            );
          })
        : null}
      {counterPlayer ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('tracker.countersFor', { name: counterPlayer.name })}
          className={(() => {
            const counterIndex = Math.max(
              0,
              state.players.findIndex((row) => row.id === counterPlayer.id),
            );
            const counterTurn = duelBoard
              ? duelPlayerSheetTurnClass(
                  activeBoardLayout,
                  counterIndex,
                  !landscape,
                )
              : podPlayerTurnClass(counterPlayer.id);
            const counterSideways = counterTurn.includes('h-[100dvw]');
            return counterSideways
              ? cx(
                  'bg-void/95 z-50 flex p-2 backdrop-blur-sm',
                  counterTurn,
                )
              : inBoardOverlayClass(
                  'z-50 bg-void/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] backdrop-blur-sm',
                  counterTurn,
                );
          })()}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setCounterPlayerId(null);
            }
          }}
        >
          <div className="flex h-full w-full min-h-0">
            <CounterSheet
              player={counterPlayer}
              disabled={Boolean(state.winnerId)}
              includeCommanderTax={commanderRules}
              turned={podLandscape || (duelBoard && activeBoardLayout === 'wide' && !landscape)}
              dispatch={(action) => send({ type: 'action', action })}
              onClose={() => setCounterPlayerId(null)}
            />
          </div>
        </div>
      ) : null}
      {/*
        On a wide board the menu turns with the totals. On a portrait board it
        stays upright, with full-width rows so the labels fit.
      */}
      {menuOpen ? (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('tracker.matchMenu')}
              className={
                duelBoard && activeBoardLayout === 'wide' && !landscape
                  ? 'bg-void/95 absolute top-1/2 left-1/2 z-50 flex h-[100dvw] w-[100dvh] -translate-x-1/2 -translate-y-1/2 rotate-90 p-2 backdrop-blur-sm'
                  : inBoardOverlayClass(
                      'z-50 bg-void/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] backdrop-blur-sm',
                    )
              }
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  setMenuOpen(false);
                }
              }}
            >
              <MatchMenu
                deviceControls={
                  <>
                    <TableShareControls share={tableShare} monitor={controller?.monitor} />
                    {playerControls}
                  </>
                }
                sideways={duelBoard && activeBoardLayout === 'wide' && !landscape}
                horizontal={duelBoard ? undefined : podLandscape}
                state={state}
                elapsed={elapsed}
                canUndo={past.length > 0}
                seatLayout={seatLayout}
                archenemyBoard={archenemyBoard}
                boardLayout={activeBoardLayout}
                onBoardLayout={setBoardLayout}
                finishLabel={finishLabel}
                dispatch={(action) => send({ type: 'action', action })}
                onUndo={() => {
                  send({ type: 'undo' });
                }}
                onFinish={finish}
                onQuit={onQuit}
                onOpenDesk={onOpenDesk}
                onCheckRole={
                  deviceTreachery
                    ? () => setTreacheryRolesOpen(true)
                    : onCheckRole
                }
                onChallenges={
                  commanderRules && onChallengeComplete
                    ? () => {
                        setMenuOpen(false);
                        setChallengesOpen(true);
                      }
                    : undefined
                }
                onRules={() => {
                  setMenuOpen(false);
                  setRulesOpen(true);
                }}
                onMagicRules={() => {
                  setMenuOpen(false);
                  setMagicRulesOpen(true);
                }}
                onDiceTools={(tool) => {
                  setMenuOpen(false);
                  setDiceToolsOpen(tool);
                }}
                onScheme={
                  archenemyBoard
                    ? () => {
                        setMenuOpen(false);
                        send({ type: 'action', action: { type: 'scheme' } });
                        setSchemeOpen(true);
                      }
                    : undefined
                }
                onTargets={
                  gameMode === 'assassin'
                    ? () => {
                        setMenuOpen(false);
                        setAssassinTargetsOpen(true);
                      }
                    : undefined
                }
                onPlayerLost={
                  gameMode === 'assassin'
                    ? (playerId) => {
                        setMenuOpen(false);
                        setAssassinVictimId(playerId);
                      }
                    : undefined
                }
                onClose={() => setMenuOpen(false)}
              />
            </div>
          ) : null}
      {diceToolsOpen
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={
                diceToolsOpen === 'coin'
                  ? t('tracker.coins')
                  : t('tracker.dice')
              }
              className={trackerOverlayClass(
                'z-50 bg-void/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] backdrop-blur-sm',
              )}
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  setDiceToolsOpen(false);
                }
              }}
            >
              <DiceToolsSheet
                focus={diceToolsOpen}
                onClose={() => setDiceToolsOpen(false)}
              />
            </div>,
            document.body,
          )
        : null}
      {magicRulesOpen
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('tracker.magicRules.title')}
              className={trackerOverlayClass(
                'z-[70] bg-void pb-[max(0px,env(safe-area-inset-bottom))] pl-[max(0px,env(safe-area-inset-left))] pr-[max(0px,env(safe-area-inset-right))] pt-[max(0px,env(safe-area-inset-top))]',
              )}
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  setMagicRulesOpen(false);
                }
              }}
            >
              <MagicRulesPanel
                onClose={() => setMagicRulesOpen(false)}
                loadingLabel={t('tracker.magicRules.loading')}
                failedMessage={t('tracker.magicRules.failed')}
                closeLabel={t('tracker.magicRules.close')}
              />
            </div>,
            document.body,
          )
        : null}
      {rulesSheet}
      {assassinTargetsOpen
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('tracker.secretContracts')}
              className={trackerOverlayClass(
                'z-[70] bg-void/95 p-2 backdrop-blur-sm',
              )}
            >
              <AssassinTargetsSheet
                players={state.players}
                targets={state.assassinTargets}
                scores={state.assassinScores}
                onClose={() => setAssassinTargetsOpen(false)}
              />
            </div>,
            document.body,
          )
        : null}
      {treacheryRolesOpen
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('tracker.secretIdentities')}
              className="bg-void/95 fixed inset-x-0 top-0 z-[70] flex h-[100dvh] p-2 backdrop-blur-sm"
            >
              <TreacheryRolesSheet
                players={state.players}
                roles={state.treacheryRoles}
                identities={state.treacheryIdentities}
                unveiled={state.treacheryUnveiled}
                onUnveil={(playerId) =>
                  send({
                    type: 'action',
                    action: { type: 'unveilTreachery', playerId },
                  })
                }
                onClose={() => setTreacheryRolesOpen(false)}
              />
            </div>,
            document.body,
          )
        : null}
      {assassinVictim
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('tracker.whoEliminatedSeat', {
                n:
                  playerSeatIndex(state.players, assassinVictim.id) + 1,
              })}
              className={trackerOverlayClass(
                'z-[75] items-center justify-center bg-void/95 p-4 backdrop-blur-sm',
              )}
            >
              <section className="border-muted/25 bg-hull flex h-[min(36rem,90dvh)] w-full max-w-lg flex-col rounded-2xl border p-5 text-center">
                <Crosshair
                  size={28}
                  aria-hidden
                  className="text-danger mx-auto mb-2 shrink-0"
                />
                <h4 className="font-display mb-1 flex shrink-0 items-center justify-center gap-2 text-lg font-bold">
                  <span>{t('tracker.whoEliminatedPrompt')}</span>
                  <span
                    className="size-4 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
                    style={{
                      backgroundColor: playerColor(
                        state.players,
                        assassinVictim.id,
                      ),
                    }}
                    aria-label={t('tracker.seatN', {
                      n:
                        playerSeatIndex(state.players, assassinVictim.id) +
                        1,
                    })}
                  />
                  <span className="sr-only">
                    {t('tracker.seatN', {
                      n:
                        playerSeatIndex(state.players, assassinVictim.id) +
                        1,
                    })}
                  </span>
                </h4>
                <p className="text-muted mb-4 shrink-0 text-sm">
                  {t('tracker.whoEliminatedHint')}
                </p>
                <SeatPickBoard
                  players={state.players}
                  seatLayout={seatLayout}
                  archenemyBoard={archenemyBoard}
                  archenemyId={state.archenemyId}
                  boardLayout={activeBoardLayout}
                  selectedIds={new Set([assassinVictim.id])}
                  disabledIds={
                    new Set([
                      assassinVictim.id,
                      ...state.players
                        .filter((player) => player.eliminated)
                        .map((player) => player.id),
                    ])
                  }
                  onSelect={(killerId) => {
                    send({
                      type: 'action',
                      action: {
                        type: 'assassinate',
                        victimId: assassinVictim.id,
                        killerId,
                      },
                    });
                    setAssassinVictimId(null);
                  }}
                />
                <Button
                  variant="ghost"
                  className="mt-3 shrink-0"
                  onClick={() => {
                    send({
                      type: 'action',
                      action: {
                        type: 'assassinate',
                        victimId: assassinVictim.id,
                        killerId: null,
                      },
                    });
                    setAssassinVictimId(null);
                  }}
                >
                  {t('tracker.noPlayerUnknown')}
                </Button>
              </section>
            </div>,
            document.body,
          )
        : null}
      {publicIdentityPlayerId && publicIdentities[publicIdentityPlayerId]
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('tracker.revealedIdentity')}
              className="bg-void/90 fixed inset-0 z-[80] flex items-center justify-center p-4 backdrop-blur-md"
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  setPublicIdentityPlayerId(null);
                }
              }}
            >
              <section className="relative max-h-full max-w-md">
                <img
                  src={assetUrl(publicIdentities[publicIdentityPlayerId].image)}
                  alt={publicIdentities[publicIdentityPlayerId].name}
                  className="max-h-[90dvh] max-w-full rounded-xl shadow-2xl"
                />
                <button
                  type="button"
                  aria-label={t('tracker.closeRevealedIdentity')}
                  className="bg-void/90 text-ink absolute top-2 right-2 flex size-9 items-center justify-center rounded-full"
                  onClick={() => setPublicIdentityPlayerId(null)}
                >
                  <X size={18} aria-hidden />
                </button>
              </section>
            </div>,
            document.body,
          )
        : null}
      {challengesOpen
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('tracker.commanderChallenges')}
              className={trackerOverlayClass(
                'z-50 bg-void/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] backdrop-blur-sm',
              )}
            >
              <ChallengeSheet
                pack={challengePack}
                players={state.players}
                progress={challengeProgress}
                onClaim={async (challengeId, participantId) => {
                  if (!onChallengeComplete) {
                    return;
                  }
                  setChallengeError(null);
                  try {
                    const created = await onChallengeComplete(
                      challengeId,
                      participantId,
                      'manual',
                    );
                    if (created) {
                      const challenge = challengePack.challenges.find(
                        (row) => row.id === challengeId,
                      );
                      setChallengeNotice(
                        t('tracker.challengeCompleted', {
                          name:
                            challenge?.name ?? t('tracker.challengeFallback'),
                        }),
                      );
                    }
                  } catch (caught) {
                    setChallengeError(
                      caught instanceof Error
                        ? caught.message
                        : t('common.errors.saveChallenge'),
                    );
                  }
                }}
                onClose={() => setChallengesOpen(false)}
              />
            </div>,
            document.body,
          )
        : null}
      {dungeonPlayer
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('tracker.dungeonFor', { name: dungeonPlayer.name })}
              className={trackerOverlayClass(
                'z-50 bg-void/95 backdrop-blur-sm',
              )}
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  setDungeonPlayerId(null);
                }
              }}
            >
              <div className={cx(
                'flex min-h-0 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]',
                dungeonSideways ? dungeonTurn : cx('relative h-full w-full', dungeonTurn),
              )}>
                <DungeonTracker
                  state={state}
                  playerId={dungeonPlayer.id}
                  sideways={dungeonSideways}
                  dispatch={(action) => send({ type: 'action', action })}
                  onClose={() => setDungeonPlayerId(null)}
                />
              </div>
            </div>,
            document.body,
          )
        : null}
      {/*
        A called game answers every control with nothing, so the result is the
        one thing on screen that still does something: leave, or take the call
        back. The board stays visible around the card, because the pod usually
        wants a last look at the totals before the seats are cleared.
      */}
      {winner && !resultHidden
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('tracker.matchResult')}
              className={trackerOverlayClass(
                'z-[60] items-center justify-center bg-void/70 p-3 backdrop-blur-sm',
              )}
            >
              <section className="border-warning/40 bg-hull/95 w-full max-w-xs rounded-2xl border p-4 text-center shadow-[0_18px_50px_-24px_var(--color-void)]">
                <Trophy
                  size={26}
                  aria-hidden
                  className="text-warning fill-warning/30 mx-auto mb-2"
                />
                <div className="mb-2 flex items-center justify-center gap-2">
                  {teamForPlayer(state, winner.id).map((seat) => (
                    <span
                      key={seat.id}
                      className="size-4 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
                      style={{
                        backgroundColor: seatColor(seat.colorIndex),
                      }}
                      aria-label={t('tracker.seatN', {
                        n: playerSeatIndex(state.players, seat.id) + 1,
                      })}
                    />
                  ))}
                </div>
                <h2 className="font-display text-lg leading-tight font-bold">
                  {t('tracker.victory')}
                </h2>
                <p className="mt-1 break-words text-sm font-semibold">
                  {teamForPlayer(state, winner.id).map(seat =>
                    players.find(player => player.id === seat.id)?.name || seat.name,
                  ).join(' & ')}
                </p>
                <p className="text-muted mb-3 font-mono text-sm tabular-nums">
                  {formatClock(elapsed)}
                </p>
                {/*
                  The secret is only worth keeping while the game is live, and
                  the table always wants to know who was hunting whom.
                */}
                {deviceTreachery ? (
                  <ul className="border-muted/20 mb-3 space-y-1 rounded-xl border p-3 text-left text-xs">
                    {state.players.map((player, index) => {
                      const role = state.treacheryRoles?.[player.id];
                      return role ? (
                        <li
                          key={player.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className="size-3 shrink-0 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
                              style={{
                                backgroundColor: seatColor(player.colorIndex),
                              }}
                              aria-hidden
                            />
                            <span className="text-muted truncate">
                              {t('tracker.seatN', { n: index + 1 })}
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold">
                            {t(`modes.treachery.roles.${role}.name`)}
                          </span>
                        </li>
                      ) : null;
                    })}
                  </ul>
                ) : null}
                {confirmation &&
                !(challengeProgress?.[confirmation.participantId]
                  ?.completedChallengeIds.includes(
                  confirmation.challenge.id,
                ) ?? false) &&
                !attemptedChallenges.current.has(
                  `${confirmation.participantId}:${confirmation.challenge.id}`,
                ) &&
                !confirmationDismissed ? (
                  <div className="border-warning/25 bg-warning/5 mb-3 rounded-xl border p-3">
                    <p className="mb-2 text-xs">
                      {confirmation.challenge.confirmationQuestion}
                    </p>
                    <div className="flex justify-center gap-2">
                      <Button
                        size="sm"
                        variant="neon"
                        onClick={() => {
                          const key = `${confirmation.participantId}:${confirmation.challenge.id}`;
                          attemptedChallenges.current.add(key);
                          setConfirmationDismissed(true);
                          setChallengeSaving((count) => count + 1);
                          void onChallengeComplete?.(
                            confirmation.challenge.id,
                            confirmation.participantId,
                            'confirmation',
                            true,
                          )
                            .then((created) => {
                              if (created) {
                                setChallengeNotice(
                                  t('tracker.challengeCompleted', {
                                    name: confirmation.challenge.name,
                                  }),
                                );
                              }
                            })
                            .catch((caught: unknown) => {
                              attemptedChallenges.current.delete(key);
                              setChallengeError(
                                caught instanceof Error
                                  ? caught.message
                                  : t('common.errors.saveChallenge'),
                              );
                            })
                            .finally(() =>
                              setChallengeSaving((count) =>
                                Math.max(0, count - 1),
                              ),
                            );
                        }}
                      >
                        {t('tracker.yes')}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          attemptedChallenges.current.add(
                            `${confirmation.participantId}:${confirmation.challenge.id}`,
                          );
                          setConfirmationDismissed(true);
                        }}
                      >
                        {t('tracker.no')}
                      </Button>
                    </div>
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {onReplay ? (
                    <Button
                      variant="neon"
                      size="sm"
                      disabled={finishing || replaying || challengeSaving > 0}
                      onClick={() => void replay()}
                    >
                      {replaying
                        ? t('common.loading')
                        : t('tracker.playAgain')}
                    </Button>
                  ) : null}
                  <Button
                    variant={onReplay ? 'glass' : 'neon'}
                    size="sm"
                    disabled={finishing || replaying || challengeSaving > 0}
                    onClick={() => void finish()}
                  >
                    {finishing
                      ? t('common.submitting')
                      : challengeSaving > 0
                        ? t('tracker.savingChallenges')
                        : finishLabel}
                  </Button>
                  {past.length > 0 ? (
                    <Button
                      variant="glass"
                      size="sm"
                      onClick={() => {
                        send({ type: 'undo' });
                      }}
                    >
                      <Undo2 size={14} aria-hidden />
                      {t('tracker.undo')}
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setResultHidden(true)}
                  >
                    {t('tracker.reviewBoard')}
                  </Button>
                </div>
                {onReplay ? (
                  <p className="text-muted mt-2 text-[0.7rem]">
                    {t('tracker.playAgainHint')}
                  </p>
                ) : null}
                {finishError ? (
                  <p className="text-danger mt-3 text-xs">{finishError}</p>
                ) : null}
                {challengeError ? (
                  <p className="text-danger mt-2 text-xs">{challengeError}</p>
                ) : null}
              </section>
            </div>,
            document.body,
          )
        : null}
      {challengeNotice ? (
        <p
          role="status"
          className="border-neon/40 bg-void/95 text-neon fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 z-[70] flex -translate-x-1/2 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs shadow-lg"
        >
          <Sparkles size={13} aria-hidden />
          {challengeNotice}
        </p>
      ) : null}
    </section>
  );
}

/*
  Minutes are left to run past sixty rather than rolled into hours: a pod cares
  how long the game has gone, and "94:12" says that in the width the button has.
*/
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes)}:${String(seconds).padStart(2, '0')}`;
}

/** Warms the dial's rim to match whatever the sky behind it is doing. */
function dayNightRing(dayNight: TrackerState['dayNight']): string {
  if (dayNight === 'day') {
    return 'border-warning/50';
  }
  if (dayNight === 'night') {
    return 'border-beam/50';
  }
  return 'border-muted/25';
}

/** How long the landing strobe runs before the glow settles: three 150ms beats. */
const SPOTLIGHT_FLASH_MS = 450;

/**
 * Runs the draw for the starting seat and holds the result.
 *
 * The spotlight sweeps the board, strobes on the seat the engine drew, then
 * holds until the table taps Start (which begins the clock). Restored games
 * skip the spin. `moves` retires the glow only after the match has begun.
 */
function useFirstPlayerSpotlight(
  state: TrackerState,
  moves: number,
): {
  playerId: string | null;
  phase: 'sweep' | 'flash' | 'hold';
  /** True once the opening draw is ready for the Start button. */
  kickoffReady: boolean;
} {
  const [plan, setPlan] = useState<RevealHop[] | null>(null);
  const [hop, setHop] = useState(0);
  const [held, setHeld] = useState(false);
  /*
    A game restored from storage has already had its draw, and replaying the
    spin on every reload would be a lie about where the game stands. Only a
    board that starts under this mount earns the animation.
  */
  const drawn = useRef(Boolean(state.firstPlayerId));
  const movesAtDraw = useRef(moves);

  useEffect(() => {
    if (!state.firstPlayerId) {
      drawn.current = false;
      setPlan(null);
      setHop(0);
      setHeld(false);
      return;
    }
    if (drawn.current) {
      return;
    }
    drawn.current = true;
    movesAtDraw.current = moves;
    setHop(0);
    setHeld(false);
    setPlan(
      planFirstPlayerReveal(
        state.teamMode === 'emperor'
          ? state.emperorIds
          : state.teams
          ? state.teams.flatMap((team) => team[0] ?? [])
          : state.players.map((row) => row.id),
        state.firstPlayerId,
      ),
    );
  }, [
    moves,
    state.emperorIds,
    state.firstPlayerId,
    state.players,
    state.teamMode,
    state.teams,
  ]);

  useEffect(() => {
    const next = plan?.[hop + 1];
    if (!next) {
      return;
    }
    const timer = window.setTimeout(() => setHop(hop + 1), next.delayMs);
    return () => window.clearTimeout(timer);
  }, [hop, plan]);

  // The strobe is a one-shot, so the glow goes steady on its own clock rather
  // than waiting on the pod.
  const landed = plan !== null && hop === plan.length - 1;
  useEffect(() => {
    if (!landed) {
      return;
    }
    const timer = window.setTimeout(() => setHeld(true), SPOTLIGHT_FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [landed]);

  // Kickoff clears the spotlight; later board moves do the same once the clock
  // is running. Before Start, life taps must not steal the opening glow.
  useEffect(() => {
    if (state.startedAt == null || !plan) {
      return;
    }
    setPlan(null);
  }, [state.startedAt, plan]);

  useEffect(() => {
    if (state.startedAt == null || !plan) {
      return;
    }
    if (moves !== movesAtDraw.current) {
      setPlan(null);
    }
  }, [moves, plan, state.startedAt]);

  const kickoffReady =
    Boolean(state.firstPlayerId) &&
    state.startedAt == null &&
    (held || (drawn.current && plan === null));

  return {
    playerId: plan?.[hop]?.playerId ?? null,
    phase: landed ? (held ? 'hold' : 'flash') : 'sweep',
    kickoffReady,
  };
}

/** Ticks only while the clock is actually running, so a pause costs nothing. */
function useMatchClock(state: TrackerState): number {
  const [now, setNow] = useState(() => Date.now());
  const running = Boolean(state.startedAt) && !state.pausedAt;
  useEffect(() => {
    if (!running) {
      return;
    }
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, [running]);
  return elapsedMs(state, running ? now : Date.now());
}

/*
  Everything here belongs to the table rather than to a seat: the clock, the
  turn cycle's day and night, the walk-back, and calling the game. Anything that
  belongs to one player stays on that player's card, within their reach, which
  is why no counter or designation appears in here.
*/
function menuControlClass(
  className: string,
  kind: 'grid' | 'stack' | 'large' = 'grid',
): string {
  const tablet =
    kind === 'large'
      ? tabletMenuButtonLargeClass()
      : kind === 'stack'
        ? tabletMenuStackButtonClass()
        : tabletMenuButtonClass();
  return cx(className, tablet);
}

function MatchMenu({
  deviceControls,
  state,
  elapsed,
  canUndo,
  seatLayout,
  archenemyBoard,
  boardLayout,
  onBoardLayout,
  finishLabel,
  dispatch,
  onUndo,
  onFinish,
  onQuit,
  onOpenDesk,
  onCheckRole,
  onChallenges,
  onRules,
  onMagicRules,
  onDiceTools,
  onScheme,
  onTargets,
  onPlayerLost,
  onClose,
  sideways = false,
  horizontal,
}: {
  deviceControls: ReactNode;
  state: TrackerState;
  elapsed: number;
  canUndo: boolean;
  seatLayout: 'default' | 'star';
  archenemyBoard: boolean;
  boardLayout: DuelBoardLayout;
  onBoardLayout: (layout: DuelBoardLayout) => void;
  finishLabel: string;
  dispatch: (action: TrackerAction) => void;
  onUndo: () => void;
  onFinish: () => Promise<void>;
  onQuit: () => void;
  onOpenDesk?: () => void;
  onCheckRole?: () => void;
  onChallenges?: () => void;
  onRules: () => void;
  onMagicRules: () => void;
  onDiceTools: (tool: 'coin' | 'dice') => void;
  onScheme?: () => void;
  onTargets?: () => void;
  onPlayerLost?: (playerId: string) => void;
  onClose: () => void;
  /** Wide board on a tall phone: the menu itself is turned, so use the square. */
  sideways?: boolean;
  /** Selected board orientation, independent of the physical viewport. */
  horizontal?: boolean;
}) {
  const { t } = useTranslation();
  const { openFeedback } = useFeedback();
  const landscape = useLandscape();
  const [arrangeSeats, setArrangeSeats] = useState(false);
  const [pickLayout, setPickLayout] = useState(false);
  const [pickLoser, setPickLoser] = useState(false);
  const [pickWinner, setPickWinner] = useState(false);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [confirmLoserId, setConfirmLoserId] = useState<string | null>(null);
  const [confirmWinnerId, setConfirmWinnerId] = useState<string | null>(null);
  const paused = Boolean(state.pausedAt);
  const decided = Boolean(state.winnerId);
  const winner = state.players.find((row) => row.id === state.winnerId) ?? null;
  const menuWinnerTeam = winner ? teamForPlayer(state, winner.id) : [];

  function closeSeatPick() {
    setArrangeSeats(false);
    setPickLayout(false);
    setPickLoser(false);
    setPickWinner(false);
    setSelectedSeatId(null);
    setConfirmLoserId(null);
    setConfirmWinnerId(null);
  }

  const layoutChoices = duelBoardLayouts(state.players.length);

  if (pickLayout) {
    return (
      <section className="flex h-full w-full flex-col">
        <header className="mb-1 flex shrink-0 items-center justify-between gap-3">
          <h4 className="font-display truncate text-sm leading-tight font-bold">
            {t('tracker.changeLayout')}
          </h4>
          <button
            type="button"
            aria-label={t('common.close')}
            onClick={onClose}
            className="border-muted/25 text-muted hover:text-ink hover:border-muted/50 flex size-8 shrink-0 items-center justify-center rounded-full border transition tablet:size-12"
          >
            <X size={18} aria-hidden />
          </button>
        </header>
        <p className="text-muted mb-3 shrink-0 text-center text-xs">
          {t('tracker.changeLayoutHint')}
        </p>
        <div
          className={cx(
            'grid min-h-0 flex-1 gap-3',
            // Wide turns the menu, and a row of choices lands as a column on
            // the phone. Portrait keeps the menu upright, so stack the choices
            // here too. Wide stays the top tap either way.
            sideways || horizontal ? 'grid-cols-2' : 'grid-cols-1 grid-rows-2',
          )}
        >
          {layoutChoices.map((layout) => (
            <LayoutChoice
              key={layout}
              layout={layout}
              playerCount={state.players.length}
              sideways={sideways}
              selected={layout === boardLayout}
              onSelect={() => onBoardLayout(layout)}
            />
          ))}
        </div>
      </section>
    );
  }

  if (arrangeSeats || pickLoser || pickWinner) {
    const title = arrangeSeats
      ? t('tracker.rearrangeSeats')
      : pickLoser
        ? t('tracker.playerLost')
        : t('tracker.gameWonBy');
    const hint = arrangeSeats
      ? t('tracker.rearrangeSeatsHint')
      : pickLoser
        ? t('tracker.pickLoserHint')
        : t('tracker.pickWinnerHint');
    const disabledIds = new Set(
      state.players
        .filter((seat) => seat.eliminated)
        .map((seat) => seat.id),
    );
    const confirmId = confirmLoserId ?? confirmWinnerId;
    const confirmingLoss = Boolean(confirmLoserId);
    const confirmSeat = confirmId
      ? state.players.find((seat) => seat.id === confirmId)
      : null;
    const confirmSeatIndex = confirmId
      ? playerSeatIndex(state.players, confirmId)
      : 0;
    return (
      <section className="relative flex h-full w-full flex-col">
        <header className="mb-1 flex shrink-0 items-center justify-between gap-3">
          <h4 className="font-display truncate text-sm leading-tight font-bold">
            {title}
          </h4>
          <button
            type="button"
            aria-label={t('common.close')}
            onClick={onClose}
            className="border-muted/25 text-muted hover:text-ink hover:border-muted/50 flex size-8 shrink-0 items-center justify-center rounded-full border transition tablet:size-12"
          >
            <X size={18} aria-hidden />
          </button>
        </header>
        <p className="text-muted mb-2 shrink-0 text-center text-xs">{hint}</p>
        <SeatPickBoard
          players={state.players}
          seatLayout={seatLayout}
          archenemyBoard={archenemyBoard}
          archenemyId={state.archenemyId}
          boardLayout={boardLayout}
          turnedMenu={sideways}
          selectedIds={
            new Set(
              [
                arrangeSeats ? selectedSeatId : null,
                confirmId,
              ].filter(Boolean) as string[],
            )
          }
          disabledIds={
            arrangeSeats ? undefined : disabledIds
          }
          showNames
          onSelect={(seatId) => {
            if (arrangeSeats) {
              if (!selectedSeatId) {
                setSelectedSeatId(seatId);
                return;
              }
              if (selectedSeatId === seatId) {
                setSelectedSeatId(null);
                return;
              }
              const order = swapStarSeats(
                state.players.map((player) => player.id),
                selectedSeatId,
                seatId,
              );
              dispatch({ type: 'reorderPlayers', order });
              setSelectedSeatId(null);
              return;
            }
            if (pickLoser) {
              setConfirmLoserId(seatId);
              return;
            }
            setConfirmWinnerId(seatId);
          }}
        />
        {confirmSeat ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              confirmingLoss
                ? t('tracker.confirmPlayerLost')
                : t('tracker.confirmPlayerWon')
            }
            className="bg-void/90 absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 rounded-xl p-4 text-center backdrop-blur-sm"
          >
            <span
              className="size-8 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
              style={{ backgroundColor: seatColor(confirmSeat.colorIndex) }}
              aria-label={t('tracker.seatN', { n: confirmSeatIndex + 1 })}
            />
            <p className="font-display text-base font-semibold">
              {confirmingLoss
                ? t('tracker.confirmPlayerLost')
                : t('tracker.confirmPlayerWon')}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  const seatId = confirmSeat.id;
                  if (confirmingLoss) {
                    closeSeatPick();
                    if (onPlayerLost) {
                      onPlayerLost(seatId);
                    } else {
                      dispatch({ type: 'eliminate', playerId: seatId });
                    }
                    return;
                  }
                  dispatch({ type: 'winner', playerId: seatId });
                  closeSeatPick();
                }}
              >
                {confirmingLoss
                  ? t('tracker.yesTheyLost')
                  : t('tracker.yesTheyWon')}
              </Button>
              <Button
                size="sm"
                variant="glass"
                onClick={() => {
                  setConfirmLoserId(null);
                  setConfirmWinnerId(null);
                }}
              >
                {confirmingLoss
                  ? t('tracker.noStillIn')
                  : t('tracker.noNotWinner')}
              </Button>
            </div>
          </div>
        ) : null}
      </section>
    );
  }

  return (
    <section className="match-menu flex h-full w-full flex-col overflow-y-auto overscroll-contain">
      <div className="match-menu__layout flex min-h-0 flex-1 flex-col">
      <header className="match-menu__header mb-2 flex shrink-0 items-center justify-between gap-3">
        <h4 className="font-display truncate text-sm leading-tight font-bold">
          {t('tracker.match')}
        </h4>
        <div className="flex items-center gap-2">
          <LanguageSwitcher align="end" />
          <button
            type="button"
            className="border-muted/25 bg-hull/80 text-muted hover:text-neon hover:border-neon/40 inline-flex size-11 shrink-0 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition-transform active:scale-[0.97]"
            aria-label={t('feedback.open')}
            title={t('feedback.open')}
            onClick={() =>
              openFeedback({
                participantStatus: 'playing',
                gameMode: state.gameMode,
              })
            }
          >
            <MessageSquare size={17} aria-hidden />
          </button>
          <ThemeToggle />
          <button
            type="button"
            aria-label={t('tracker.closeMatchMenu')}
            onClick={onClose}
            className="border-muted/25 text-muted hover:text-ink hover:border-muted/50 flex size-8 shrink-0 items-center justify-center rounded-full border transition tablet:size-12"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
      </header>
      <div className="match-menu__device shrink-0">{deviceControls}</div>
      <div
        className={cx(
          'match-menu__panes grid min-h-[32rem] shrink-0 flex-1 gap-2',
          // A wide screen keeps the four panes in a square. A tall screen
          // gives each pane the full width, so a pair of options sits on one
          // row the way it did when the menu was horizontal.
          (horizontal ?? (sideways || landscape))
            ? 'grid-cols-2 grid-rows-2'
            : 'grid-cols-1 overflow-y-auto [grid-auto-rows:minmax(min-content,1fr)]',
        )}
      >
        {/* Top left: dice, coins, day/night */}
        <MatchMenuPane title={t('tracker.menuTable')} dense>
          <div className={cx('grid w-full grid-cols-2 gap-1.5', tabletMenuGridClass())}>
            <Button
              size="sm"
              variant="glass"
              className={menuControlClass('h-9 w-full justify-start px-2.5')}
              onClick={() => onDiceTools('dice')}
            >
              <Dices size={14} aria-hidden />
              {t('tracker.dice')}
            </Button>
            <Button
              size="sm"
              variant="glass"
              className={menuControlClass('h-9 w-full justify-start px-2.5')}
              onClick={() => onDiceTools('coin')}
            >
              <Coins size={14} aria-hidden />
              {t('tracker.coins')}
            </Button>
            <Button
              size="sm"
              variant={state.dayNight === 'day' ? 'neon' : 'glass'}
              className={menuControlClass('h-9 w-full justify-start px-2.5')}
              disabled={decided}
              onClick={() => {
                dispatch({ type: 'dayNight', value: 'day' });
              }}
            >
              <Sun size={14} aria-hidden />
              {t('tracker.dayButton')}
            </Button>
            <Button
              size="sm"
              variant={state.dayNight === 'night' ? 'neon' : 'glass'}
              className={menuControlClass('h-9 w-full justify-start px-2.5')}
              disabled={decided}
              onClick={() => {
                dispatch({ type: 'dayNight', value: 'night' });
              }}
            >
              <Moon size={14} aria-hidden />
              {t('tracker.nightButton')}
            </Button>
          </div>
        </MatchMenuPane>

        {/* Top right: clock + rearrange */}
        <MatchMenuPane
          title={t('tracker.menuTime')}
          dense
          align="start"
          header={
            <p
              className={cx(
                'match-menu__clock font-display text-[clamp(1.5rem,7vh,2.75rem)] leading-none font-bold tabular-nums tablet:text-[clamp(2.75rem,6vh,4.25rem)]',
                paused ? 'text-warning' : 'text-neon',
              )}
            >
              {formatClock(elapsed)}
            </p>
          }
        >
          <div className={cx('grid w-full grid-cols-2 gap-1.5', tabletMenuGridClass())}>
            <Button
              size="sm"
              variant={paused ? 'neon' : 'glass'}
              className={menuControlClass('h-9 w-full')}
              onClick={() => {
                dispatch({ type: 'pause' });
              }}
            >
              {paused ? (
                <Play size={14} aria-hidden />
              ) : (
                <Pause size={14} aria-hidden />
              )}
              {paused ? t('tracker.resume') : t('tracker.pause')}
            </Button>
            <Button
              size="sm"
              variant="glass"
              className={menuControlClass('h-9 w-full')}
              disabled={!canUndo}
              onClick={onUndo}
            >
              <Undo2 size={14} aria-hidden />
              {t('tracker.undo')}
            </Button>
          </div>
          {onScheme ? (
            <Button
              size="sm"
              variant="neon"
              className={menuControlClass('h-9 w-full justify-start', 'stack')}
              disabled={decided || state.schemeOrder.length === 0}
              onClick={onScheme}
            >
              <Sparkles size={14} aria-hidden />
              {state.currentSchemeId
                ? t('tracker.nextScheme')
                : t('tracker.firstScheme')}
            </Button>
          ) : null}
          <div
            className={cx(
              'grid w-full gap-1.5',
              'grid-cols-2',
            )}
          >
            <Button
              size="sm"
              variant="glass"
              className={menuControlClass(
                'h-auto min-h-9 w-full justify-start !whitespace-normal px-2 text-left leading-tight',
                'stack',
              )}
              disabled={decided || state.players.length < 2}
              onClick={() => {
                setSelectedSeatId(null);
                setConfirmLoserId(null);
                setConfirmWinnerId(null);
                setPickLoser(false);
                setPickWinner(false);
                setPickLayout(false);
                setArrangeSeats(true);
              }}
            >
              <ArrowUpDown size={14} className="shrink-0" aria-hidden />
              {t('tracker.rearrangeSeats')}
            </Button>
            {layoutChoices.length > 1 ? (
              <Button
                size="sm"
                variant="glass"
                className={menuControlClass(
                  'h-auto min-h-9 w-full justify-start !whitespace-normal px-2 text-left leading-tight',
                  'stack',
                )}
                onClick={() => {
                  setSelectedSeatId(null);
                  setConfirmLoserId(null);
                  setConfirmWinnerId(null);
                  setPickLoser(false);
                  setPickWinner(false);
                  setArrangeSeats(false);
                  setPickLayout(true);
                }}
              >
                <LayoutGrid size={14} className="shrink-0" aria-hidden />
                {t('tracker.changeLayout')}
              </Button>
            ) : null}
          </div>
        </MatchMenuPane>

        {/* Bottom left: result */}
        <MatchMenuPane title={t('tracker.menuOutcome')}>
          <Button
            size="md"
            variant="glass"
            className={menuControlClass('h-11 w-full justify-start', 'large')}
            disabled={decided}
            onClick={() => {
              setSelectedSeatId(null);
              setConfirmLoserId(null);
              setConfirmWinnerId(null);
              setPickWinner(false);
              setArrangeSeats(false);
              setPickLayout(false);
              setPickLoser(true);
            }}
          >
            <UserX size={16} aria-hidden />
            {t('tracker.playerLost')}
          </Button>
          <Button
            size="md"
            variant={decided ? 'neon' : 'glass'}
            className={menuControlClass('h-11 w-full justify-start', 'large')}
            disabled={decided}
            onClick={() => {
              setSelectedSeatId(null);
              setConfirmLoserId(null);
              setConfirmWinnerId(null);
              setPickLoser(false);
              setArrangeSeats(false);
              setPickLayout(false);
              setPickWinner(true);
            }}
          >
            <Trophy size={16} aria-hidden />
            {t('tracker.gameWonBy')}
          </Button>
          {decided ? (
            <div className="flex w-full flex-col items-stretch gap-2 pt-1">
              <span className="flex items-center justify-center gap-1.5">
                {menuWinnerTeam.map((seat) => (
                  <span
                    key={seat.id}
                    className="size-3.5 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
                    style={{
                      backgroundColor: seatColor(seat.colorIndex),
                    }}
                    aria-label={t('tracker.seatN', {
                      n: playerSeatIndex(state.players, seat.id) + 1,
                    })}
                  />
                ))}
                <span className="text-muted font-mono text-[0.68rem] tracking-wide uppercase">
                  {menuWinnerTeam.map(seat => seat.name).join(' & ')}
                </span>
              </span>
              <Button
                size="md"
                variant="neon"
                className={menuControlClass('h-11 w-full', 'large')}
                onClick={() => void onFinish()}
              >
                {finishLabel}
              </Button>
            </div>
          ) : null}
        </MatchMenuPane>

        {/* Bottom right: help + quit */}
        <MatchMenuPane title={t('tracker.menuSupport')} dense>
          <div className={cx('grid w-full grid-cols-2 gap-1.5', tabletMenuGridClass())}>
            <Button
              size="sm"
              variant="glass"
              className={menuControlClass('h-9 w-full justify-start px-2.5')}
              onClick={onMagicRules}
            >
              <CircleHelp size={14} aria-hidden />
              {t('tracker.magicRules.open')}
            </Button>
            <Button
              size="sm"
              variant="glass"
              className={menuControlClass('h-9 w-full justify-start px-2.5')}
              onClick={onRules}
            >
              <BookOpen size={14} aria-hidden />
              {t('tracker.readRules')}
            </Button>
            {onChallenges ? (
              <Button
                size="sm"
                variant="glass"
                className={menuControlClass('h-9 w-full justify-start px-2.5')}
                onClick={onChallenges}
              >
                <Sparkles size={14} aria-hidden />
                {t('tracker.challenges')}
              </Button>
            ) : null}
            {onTargets ? (
              <Button
                size="sm"
                variant="glass"
                className={menuControlClass('h-9 w-full justify-start px-2.5')}
                onClick={onTargets}
              >
                <Crosshair size={14} aria-hidden />
                {t('tracker.checkTarget')}
              </Button>
            ) : null}
            {onCheckRole ? (
              <Button
                size="sm"
                variant="glass"
                className={menuControlClass('h-9 w-full justify-start px-2.5')}
                onClick={() => {
                  onClose();
                  onCheckRole();
                }}
              >
                <Eye size={14} aria-hidden />
                {t('tracker.checkMyRole')}
              </Button>
            ) : null}
            {onOpenDesk ? (
              <Button
                size="sm"
                variant="glass"
                className={menuControlClass('h-9 w-full justify-start px-2.5')}
                onClick={() => {
                  onClose();
                  onOpenDesk();
                }}
              >
                <LayoutDashboard size={14} aria-hidden />
                {t('host.deskTab')}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="danger"
              className={menuControlClass('h-9 w-full justify-start px-2.5')}
              title={t('tracker.quitHint')}
              onClick={onQuit}
            >
              <LogOut size={14} aria-hidden />
              {t('tracker.quitToHome')}
            </Button>
          </div>
        </MatchMenuPane>
      </div>
      </div>
    </section>
  );
}

/** One quadrant of the match menu: labelled pane with a consistent action stack. */
function MatchMenuPane({
  title,
  header,
  footer = false,
  dense = false,
  align = 'center',
  children,
}: {
  title: string;
  /** Sits on the title row — used so the clock can share TIME's height. */
  header?: ReactNode;
  /** Pin trailing content (e.g. quit) to the bottom of the pane. */
  footer?: boolean;
  /** Tighter padding/gaps for denser panes (Time, Support). */
  dense?: boolean;
  /** `start` keeps actions under the title instead of centering them in the pane. */
  align?: 'start' | 'center';
  children: ReactNode;
}) {
  return (
    <section
      className={cx(
        'match-menu__pane border-muted/20 bg-hull/40 flex min-h-0 flex-col overflow-hidden rounded-2xl border backdrop-blur-sm',
        dense ? 'gap-1.5 p-2.5 tablet:gap-3 tablet:p-4' : 'gap-2 p-3 tablet:gap-3 tablet:p-5',
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h5 className="text-muted font-mono text-[0.65rem] font-semibold tracking-[0.18em] uppercase tablet:text-sm">
          {title}
        </h5>
        {header}
      </div>
      <div
        className={cx(
          'match-menu__pane-body flex min-h-0 flex-1 flex-col overflow-hidden',
          dense ? 'gap-1.5 tablet:gap-3' : 'gap-2 tablet:gap-3',
          footer ? 'justify-between' : matchMenuBodyClass(align, false),
        )}
      >
        {children}
      </div>
    </section>
  );
}

/** Rebuild a shareable commander pick from an in-game seat (drops name-only stubs). */
function commanderSelectionFromTracker(
  commander: Commander,
): CommanderSelection | null {
  if (!commander.oracleId || !commander.cardId) {
    return null;
  }
  return {
    oracleId: commander.oracleId,
    cardId: commander.cardId,
    name: commander.name,
    artCropUri: commander.artCropUri ?? '',
    typeLine: commander.typeLine ?? '',
    oracleText: commander.oracleText ?? '',
    keywords: commander.keywords ?? [],
  };
}

/** Colour bubble + name on setup pickers so the table can claim a seat early. */
function PlayerNameBadge({ name }: { name: string }) {
  return (
    <span className="inline-block max-w-full rounded-xl bg-void/65 px-3 py-1 text-[clamp(0.75rem,4cqh,1.125rem)] leading-tight font-semibold text-ink backdrop-blur-sm">
      <span className="line-clamp-2 break-words">{name}</span>
    </span>
  );
}

function SeatLabel({
  index,
  name,
}: {
  index: number;
  name: string;
}) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center justify-center gap-1.5">
      <span
        className="size-2.5 shrink-0 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.25)]"
        style={{ backgroundColor: seatColor(index) }}
        title={t('tracker.seatColour', { name })}
        aria-hidden
      />
      <span>{name}</span>
    </span>
  );
}

/**
 * Life-tracker seat grid for picking by place — commander art + life total,
 * whole card is the only control (no +/- or chrome).
 */
function SeatPickBoard({
  players,
  seatLayout,
  archenemyBoard,
  archenemyId,
  boardLayout = 'wide',
  turnedMenu = false,
  showNames = false,
  selectedIds,
  disabledIds,
  onSelect,
}: {
  players: TrackerPlayer[];
  seatLayout: 'default' | 'star';
  archenemyBoard: boolean;
  archenemyId?: string | null;
  boardLayout?: DuelBoardLayout;
  /** The match menu is already turned for a wide board, so the seats are
   * drawn stacked and the menu turn stands them up side by side. */
  turnedMenu?: boolean;
  /** Show names when choosing seats for setup, rearrangement, or an outcome. */
  showNames?: boolean;
  selectedIds?: ReadonlySet<string>;
  disabledIds?: ReadonlySet<string>;
  onSelect: (playerId: string) => void;
}) {
  const { t } = useTranslation();
  // Inside the turned wide menu, portrait geometry plus that turn is the wide
  // board. Applying wide again would stack the seats.
  const facingLayout: DuelBoardLayout =
    players.length === 2 && turnedMenu && boardLayout === 'wide' ? 'portrait' : boardLayout;
  const sideways =
    !turnedMenu &&
    facingLayout === 'wide' &&
    players.length === 2 &&
    !useLandscape();
  return (
    <div
      data-board-layout={boardLayout}
      className={cx(
        'relative grid min-h-0 flex-1 auto-rows-fr gap-2',
        duelBoardFrameClass(facingLayout),
        archenemyBoard
          ? boardLayout === 'wide' ? 'grid-cols-3' : 'grid-cols-1'
          : seatGridClass(players.length, facingLayout),
      )}
    >
      {players.map((seat, index) => {
        const color = seatColor(seat.colorIndex);
        const selected = selectedIds?.has(seat.id) ?? false;
        const disabled = disabledIds?.has(seat.id) ?? false;
        const seatLabel = t('tracker.seatN', { n: index + 1 });
        return (
          <button
            key={seat.id}
            type="button"
            disabled={disabled}
            aria-label={showNames ? `${seat.name}, ${seatLabel}` : seatLabel}
            aria-pressed={selected}
            onClick={() => onSelect(seat.id)}
            className={cx(
              'relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border p-2 transition [container-type:size] disabled:opacity-40',
              players.length === 2
                ? duelSeatPlaceClass(facingLayout, index)
                : '',
              duelSeatClass(facingLayout),
              seat.eliminated ? 'opacity-50' : 'bg-ink/[0.03]',
              archenemyBoard &&
                seat.id === archenemyId &&
                boardLayout === 'wide' && 'col-span-3',
              seatPlacementClass(players.length, index, seatLayout, players.length === 2 ? undefined : boardLayout === 'wide'),
              selected
                ? 'border-warning ring-warning/50 ring-2'
                : 'border-muted/20 hover:border-muted/50',
            )}
          >
            <span
              className={cx(
                '[container-type:size]',
                players.length === 2 ? duelSeatFaceClass(facingLayout, index, sideways) : 'absolute inset-0',
                players.length > 2 && boardLayout === 'wide' && seatFacesAway(
                  players.length, index, seatLayout,
                  { archenemy: archenemyBoard, archenemyId, playerId: seat.id },
                ) && 'rotate-180',
              )}
            >
              <CommanderArt
                commanders={seat.commanders}
                eliminated={seat.eliminated}
              />
              <LifeRow
                life={seat.life}
                flash={null}
                color={color}
                interactive={false}
              />
              {showNames ? (
                <span className="pointer-events-none absolute inset-x-1 bottom-1.5 z-20 flex justify-center">
                  <span className="bg-void/80 text-ink max-w-full truncate rounded-full px-2 py-0.5 text-sm font-semibold shadow-sm">
                    {seat.name}
                  </span>
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function LayoutChoice({
  layout,
  playerCount,
  sideways,
  selected,
  onSelect,
}: {
  layout: DuelBoardLayout;
  playerCount: number;
  /** The menu is turned with a wide board, so the thumbnail has to be drawn
   *  in that turned space to land side by side on the phone. */
  sideways: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const title =
    layout === 'wide' ? t('tracker.layoutWide') : t('tracker.layoutPortrait');
  const hint =
    layout === 'wide'
      ? t('tracker.layoutWideHint')
      : t('tracker.layoutPortraitHint');
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cx(
        'flex h-full min-h-0 flex-col gap-2 rounded-2xl border p-3 text-left transition',
        selected
          ? 'border-neon bg-neon/10 ring-neon/50 ring-2'
          : 'border-muted/25 bg-hull/40 hover:border-muted/50',
      )}
    >
      <span
        className={cx(
          'bg-void/70 mx-auto flex min-h-0 items-center justify-center rounded-lg p-1.5',
          // Upright menu: portrait stays a tall stack. Wide is that same pair
          // turned onto its side, so the bars run across the card. A turned
          // menu keeps the wide frame, which stands up into tall columns.
          sideways
            ? 'aspect-[2/1] w-full shrink-0'
            : layout === 'wide'
              ? 'aspect-[2/1] w-44 shrink-0'
              : 'aspect-[1/2] h-44 w-auto shrink-0',
        )}
      >
        <span
          className={cx(
            'grid h-full w-full gap-1',
            playerCount !== 2
              ? seatGridClass(playerCount, layout)
              : layout === 'wide'
                ? 'grid-rows-2'
                : sideways
                  ? 'grid-cols-2'
                  : 'grid-rows-2',
          )}
        >
          {playerCount === 2 ? (
            <>
              <span
                className={cx('rounded-sm', layout === 'wide' && !sideways && 'row-start-2')}
                style={{ backgroundColor: seatColor(0) }}
              />
              <span
                className={cx('rounded-sm', layout === 'wide' && !sideways && 'row-start-1')}
                style={{ backgroundColor: seatColor(1) }}
              />
            </>
          ) : Array.from({ length: playerCount }, (_, index) => (
              <span key={index} className="rounded-sm" style={{ backgroundColor: seatColor(index) }} />
            ))}
        </span>
      </span>
      <span className="font-display text-sm font-bold">{title}</span>
      <span className="text-muted text-xs leading-snug">{hint}</span>
      <span
        aria-hidden={!selected}
        className={cx(
          'mt-auto inline-flex items-center gap-1 text-xs font-semibold',
          selected ? 'text-neon' : 'invisible',
        )}
      >
        <Check size={14} aria-hidden />
        {t('tracker.layoutSelected')}
      </span>
    </button>
  );
}

function playerColor(
  players: ReadonlyArray<{ id: string; colorIndex: number }>,
  playerId: string,
): string {
  const player = players.find((row) => row.id === playerId);
  return seatColor(player?.colorIndex ?? playerSeatIndex(players, playerId));
}

function playerSeatIndex(
  players: ReadonlyArray<{ id: string }>,
  playerId: string,
): number {
  const index = players.findIndex((player) => player.id === playerId);
  return index < 0 ? 0 : index;
}

function LifeRow({
  life,
  flash,
  flashFading = false,
  disabled = false,
  onStep,
  onEnter,
  compact = false,
  interactive = true,
  color,
  colors,
}: {
  life: number;
  flash: number | null;
  flashFading?: boolean;
  disabled?: boolean;
  onStep?: (delta: number) => void;
  onEnter?: (sign: 1 | -1) => void;
  /** Shared-life chrome: no spare vertical padding around the total. */
  compact?: boolean;
  /** When false, only the life total is shown (seat pickers). */
  interactive?: boolean;
  /** Seat colour for a single life total. */
  color?: string;
  /** Shared-life sides: blend every teammate’s colour across the total. */
  colors?: string[];
}) {
  // Size from digit count and this seat's box. The shorter side wins so a
  // wide seat and a tall seat both fill without the total leaving the card.
  const digits = String(Math.abs(life)).length;
  const palette = colors?.length ? colors : color ? [color] : [];
  const lifeStyle =
    palette.length > 1
      ? {
          backgroundImage: `linear-gradient(90deg, ${palette.join(', ')})`,
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text' as const,
          color: 'transparent',
        }
      : palette[0]
        ? { color: palette[0] }
        : undefined;
  const lifeSize =
    digits >= 5
      ? 'text-[clamp(1.25rem,min(22cqw,28cqh),6rem)]'
      : digits >= 4
        ? 'text-[clamp(1.5rem,min(28cqw,36cqh),8rem)]'
        : digits >= 3
          ? 'text-[clamp(1.75rem,min(34cqw,44cqh),11rem)]'
          : 'text-[clamp(2.5rem,min(48cqw,56cqh),16rem)]';
  return (
    <div
      className={cx(
        // Fills the seat card. Top half / bottom half are the hit zones; the
        // total is centred in the same box and does not affect layout.
        'absolute inset-0 z-10 flex min-h-0 min-w-0 flex-col',
        compact && 'relative inset-auto h-full w-full',
      )}
    >
      {interactive ? (
        <>
          <LifeButton
            delta={1}
            disabled={disabled}
            className="h-1/2 min-h-0 w-full shrink-0 items-start pt-3"
            onClick={() => onStep?.(1)}
            onLongPress={() => onEnter?.(1)}
          />
          <LifeButton
            delta={-1}
            disabled={disabled}
            className="h-1/2 min-h-0 w-full shrink-0 items-end pb-3"
            onClick={() => onStep?.(-1)}
            onLongPress={() => onEnter?.(-1)}
          />
        </>
      ) : null}
      <div className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center">
        <div className="relative flex flex-col items-center">
          <p
            className={cx(
              'font-display w-full max-w-full shrink-0 text-center leading-none font-bold tabular-nums',
              !lifeStyle && 'text-neon',
              lifeSize,
              onArt,
            )}
            style={lifeStyle}
          >
            {life}
          </p>
          {flash && flash !== 0 ? (
            <p
              className={cx(
                'font-display absolute top-full mt-1 text-sm leading-none font-bold tabular-nums transition-opacity duration-300',
                flash > 0 ? 'text-gain' : 'text-danger',
                flashFading ? 'opacity-0' : 'opacity-100',
                onArt,
              )}
            >
              {flash > 0 ? `+${String(flash)}` : String(flash)}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function LifeButton({
  delta,
  disabled,
  onClick,
  onLongPress,
  className,
}: {
  delta: number;
  disabled: boolean;
  onClick: () => void;
  onLongPress: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const timer = useRef<number | null>(null);
  const longPressed = useRef(false);
  const [pressed, setPressed] = useState(false);

  function clearTimer() {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={
        delta > 0 ? t('tracker.addLife') : t('tracker.removeLife')
      }
      onPointerDown={(event) => {
        if (disabled || event.button !== 0) {
          return;
        }
        longPressed.current = false;
        setPressed(true);
        clearTimer();
        event.currentTarget.setPointerCapture(event.pointerId);
        timer.current = window.setTimeout(() => {
          longPressed.current = true;
          onLongPress();
        }, 420);
      }}
      onPointerUp={(event) => {
        const wasLong = longPressed.current;
        clearTimer();
        setPressed(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        if (!wasLong && !disabled) {
          onClick();
        }
        longPressed.current = false;
      }}
      onPointerCancel={(event) => {
        clearTimer();
        setPressed(false);
        longPressed.current = false;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      }}
      onContextMenu={(event) => event.preventDefault()}
      className={cx(
        'font-display text-muted/35 relative flex justify-center overflow-hidden text-2xl font-bold transition-[background-color,color] duration-150 select-none disabled:opacity-40',
        tabletLifeGlyphClass(),
        pressed &&
          (delta > 0
            ? 'bg-gain/25 text-gain/80'
            : 'bg-danger/25 text-danger/80'),
      className,
    )}
    >
      <span aria-hidden className="relative z-10">
        {lifeTapGlyph(delta)}
      </span>
    </button>
  );
}

function LifeAmountPad({
  sign,
  playerName,
  turnClass = '',
  onConfirm,
  onClose,
}: {
  sign: 1 | -1;
  playerName: string;
  turnClass?: string;
  onConfirm: (amount: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [digits, setDigits] = useState('');
  const amount = Number(digits);
  const ready = digits.length > 0 && amount > 0;
  const verb = sign > 0 ? t('tracker.add') : t('tracker.removeVerb');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        sign > 0
          ? t('tracker.addLifeFor', { name: playerName })
          : t('tracker.removeLifeFor', { name: playerName })
      }
      className={trackerOverlayClass(
        'z-[80] items-center justify-center bg-void/95 p-4 backdrop-blur-md',
        turnClass,
      )}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section className="border-muted/25 bg-hull w-full max-w-sm rounded-2xl border p-4 shadow-2xl">
        <header className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-muted text-xs font-bold tracking-wider uppercase">
              {sign > 0
                ? t('tracker.addLifeLabel', { name: playerName })
                : t('tracker.removeLifeLabel', { name: playerName })}
            </p>
            <p
              className={cx(
                'font-display text-4xl font-bold tabular-nums',
                sign > 0 ? 'text-gain' : 'text-danger',
              )}
            >
              {sign > 0 ? '+' : '-'}
              {digits || '0'}
            </p>
          </div>
          <button
            type="button"
            aria-label={t('common.close')}
            onClick={onClose}
            className="border-muted/25 text-muted flex size-8 items-center justify-center rounded-full border tablet:size-12"
          >
            <X size={16} aria-hidden />
          </button>
        </header>
        <div className="mb-3 grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() =>
                  setDigits((current) => {
                    const next = `${current}${key}`.replace(/^0+(?=\d)/, '');
                    return next.slice(0, 3);
                  })
                }
                className={cx(
                  plate,
                  'border-muted/25 hover:border-neon/40 font-display h-12 rounded-xl border text-xl font-bold transition',
                )}
              >
                {key}
              </button>
            ),
          )}
          <button
            type="button"
            aria-label={t('tracker.deleteDigit')}
            onClick={() => setDigits((current) => current.slice(0, -1))}
            className={cx(
              plate,
              'border-muted/25 hover:border-neon/40 flex h-12 items-center justify-center rounded-xl border transition',
            )}
          >
            <Delete size={18} aria-hidden />
          </button>
        </div>
        <Button
          variant={sign > 0 ? 'neon' : 'danger'}
          size="lg"
          block
          disabled={!ready}
          onClick={() => onConfirm(amount)}
        >
          {verb} {ready ? String(amount) : ''}
        </Button>
      </section>
    </div>
  );
}

function Chip({
  title,
  disabled,
  interactive = true,
  onClick,
  className,
  children,
}: {
  title: string;
  disabled: boolean;
      /** False while the dial has not revealed seat chrome — readout only,
       * except callers that opt into always-tappable chips. */
      interactive?: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      tabIndex={interactive ? undefined : -1}
      disabled={disabled}
      onPointerDown={(event) => {
        if (interactive) {
          event.stopPropagation();
        }
      }}
      onClick={(event) => {
        if (!interactive) {
          return;
        }
        event.stopPropagation();
        onClick();
      }}
      className={cx(
        plate,
        'border-muted/25 flex max-w-full shrink-0 items-center gap-0.5 rounded-lg border font-mono text-xs transition disabled:opacity-40',
        commanderDamageChipPaddingClass(),
        interactive
          ? 'pointer-events-auto hover:border-neon/50'
          : 'pointer-events-none',
        className,
      )}
    >
      {children}
    </button>
  );
}

/* Recasting a commander costs two more mana each time, so the tax moves in twos. */
const COMMANDER_TAX_STEP = 2;

type CounterArtwork = {
  src: string;
  fit?: 'cover' | 'contain';
  position?: string;
  background?: string;
  zoom?: number;
  origin?: string;
};

/** Each half of the card is a touch target; the label and value pass taps through. */
function Counter({
  label,
  displayLabel,
  value,
  tone,
  artwork,
  step = 1,
  maximum,
  disabled,
  onChange,
  children,
}: {
  label: string;
  displayLabel: string;
  value: number;
  tone?: string;
  artwork?: CounterArtwork;
  step?: number;
  maximum?: number;
  disabled: boolean;
  onChange: (delta: number) => void;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={`${label}: ${String(value)}`}
      className={cx(
        'relative grid min-h-24 min-w-0 touch-manipulation grid-cols-2 overflow-hidden rounded-xl border bg-hull/75 select-none',
        value > 0 ? 'border-neon/35' : 'border-muted/20',
      )}
      style={artwork?.background ? { backgroundColor: artwork.background } : undefined}
    >
      {artwork ? (
        <>
          <img
            src={assetUrl(artwork.src)}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full"
            style={{
              objectFit: artwork.fit ?? 'cover',
              objectPosition: artwork.position ?? '50% 46%',
              transform: artwork.zoom ? `scale(${artwork.zoom})` : undefined,
              transformOrigin: artwork.origin ?? '50% 50%',
            }}
          />
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/65" />
        </>
      ) : null}
      <button
        type="button"
        title={t('tracker.lower', { label })}
        aria-label={t('tracker.lower', { label })}
        disabled={disabled || value <= 0}
        onClick={() => onChange(-step)}
        className={cx(
          'flex min-h-24 min-w-0 items-end justify-start px-2.5 pb-4 transition-transform hover:bg-ink/5 focus-visible:z-20 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neon active:bg-neon/15 disabled:opacity-30',
          artwork ? 'text-white hover:text-white' : 'text-muted hover:text-ink',
        )}
      >
        <Minus size={18} aria-hidden />
      </button>
      <button
        type="button"
        title={t('tracker.raise', { label })}
        aria-label={t('tracker.raise', { label })}
        disabled={disabled || (maximum !== undefined && value >= maximum)}
        onClick={() => onChange(step)}
        className={cx(
          'flex min-h-24 min-w-0 items-end justify-end px-2.5 pb-4 transition-transform hover:bg-neon/10 focus-visible:z-20 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neon active:bg-neon/20 disabled:opacity-30',
          artwork ? 'text-white hover:text-white' : 'text-muted hover:text-neon',
        )}
      >
        <Plus size={18} aria-hidden />
      </button>
      <span aria-hidden className={cx('pointer-events-none absolute inset-x-2 top-2.5 z-10 text-center text-xs leading-tight font-semibold', artwork ? 'text-white' : 'text-muted')}>
        <span className={artwork ? 'rounded-md bg-black/65 px-2 py-1 shadow-sm' : undefined}>{displayLabel}</span>
      </span>
      <span className={cx(
        'pointer-events-none absolute inset-x-7 bottom-3 z-10 flex min-w-0 items-center justify-center gap-1.5',
        tone || (artwork ? 'text-white' : value > 0 ? 'text-neon' : 'text-ink'),
      )}>
        {!artwork ? <span className={cx('inline-flex shrink-0', tone || 'text-neon')}>{children}</span> : null}
        <output aria-live="polite" className={cx('font-display text-2xl leading-none font-bold tabular-nums', artwork && 'rounded-md bg-black/70 px-3 py-1 shadow-sm')}>{value}</output>
      </span>
    </div>
  );
}

type CounterDefinition = {
  id: 'poison' | 'tax' | SecondaryCounter;
  label: string;
  step?: number;
  maximum?: number;
  /** Counts that are closing on a loss, so a badge can say so in colour. */
  danger?: { warn: number; alert: number };
  icon: (size: number) => React.ReactNode;
};

type CounterSpec = Omit<CounterDefinition, 'label'>;

/** Counter-sheet artwork; compact board badges retain their legible vector icons. */
const COUNTER_ARTWORK: Record<CounterDefinition['id'], CounterArtwork> = {
  acorn: { src: '/counter-art/acorn.jpg', zoom: 1.12 },
  poison: { src: '/counter-art/poison.jpg', zoom: 1.12 },
  hit: { src: '/counter-art/hit.svg', fit: 'contain', background: '#ffffff' },
  energy: { src: '/counter-art/energy.jpg', zoom: 1.12 },
  experience: { src: '/counter-art/experience.jpg', zoom: 1.12 },
  gate: { src: '/counter-art/gate.jpg' },
  rad: { src: '/counter-art/rad.jpg', position: '50% 15%' },
  ring: { src: '/counter-art/ring.jpg', position: '50% 0%', zoom: 1.25, origin: '50% 0%' },
  speed: { src: '/counter-art/speed.png', zoom: 1.12 },
  ticket: { src: '/counter-art/ticket.jpg' },
  tax: { src: '/counter-art/tax.jpg' },
};

/*
  Poison and the commander tax have fields of their own, but on screen they are
  counters like any other, so one table feeds both the sheet and the badges and
  the two cannot drift apart.
*/
const COUNTER_SPECS: CounterSpec[] = [
  {
    id: 'poison',
    danger: { warn: POISON_LIMIT - 3, alert: POISON_LIMIT },
    icon: (size) => <Skull size={size} aria-hidden />,
  },
  {
    id: 'tax',
    step: COMMANDER_TAX_STEP,
    icon: (size) => <Coins size={size} aria-hidden />,
  },
  {
    id: 'acorn',
    icon: (size) => <Nut size={size} aria-hidden />,
  },
  {
    id: 'energy',
    icon: (size) => <Zap size={size} aria-hidden />,
  },
  {
    id: 'experience',
    icon: (size) => <Award size={size} aria-hidden />,
  },
  {
    id: 'gate',
    icon: (size) => <PortalIcon size={size} />,
  },
  {
    id: 'hit',
    maximum: HIT_LIMIT,
    danger: { warn: HIT_LIMIT - 1, alert: HIT_LIMIT },
    icon: (size) => <Crosshair size={size} aria-hidden />,
  },
  {
    id: 'rad',
    icon: (size) => <Radiation size={size} aria-hidden />,
  },
  {
    id: 'ring',
    maximum: 4,
    icon: (size) => <RingIcon size={size} />,
  },
  {
    id: 'speed',
    maximum: 4,
    icon: (size) => <Gauge size={size} aria-hidden />,
  },
  {
    id: 'ticket',
    icon: (size) => <Ticket size={size} aria-hidden />,
  },
];

function counterDefinitions(
  translate: TFunction = i18n.t.bind(i18n),
): CounterDefinition[] {
  return COUNTER_SPECS.map((spec) => ({
    ...spec,
    label: translate(`tracker.counters.${spec.id}`),
  }));
}

function counterValue(
  player: TrackerPlayer,
  id: CounterDefinition['id'],
): number {
  if (id === 'poison') {
    return player.poison;
  }
  if (id === 'tax') {
    return player.commanderTax;
  }
  return player.counters?.[id] ?? 0;
}

function counterAction(
  playerId: string,
  id: CounterDefinition['id'],
  delta: number,
): TrackerAction {
  if (id === 'poison') {
    return { type: 'poison', playerId, delta };
  }
  if (id === 'tax') {
    return { type: 'tax', playerId, delta };
  }
  return { type: 'counter', playerId, counter: id, delta };
}

function counterTone(definition: CounterDefinition, value: number): string {
  if (!definition.danger) {
    return '';
  }
  if (value >= definition.danger.alert) {
    return 'text-danger font-bold';
  }
  if (value >= definition.danger.warn) {
    return 'text-warning font-bold';
  }
  return '';
}

/** The counters a seat actually holds, in the order the sheet lists them. */
export function heldCounters(
  player: TrackerPlayer,
  definitions: CounterDefinition[] = counterDefinitions(),
): { definition: CounterDefinition; value: number; tone: string }[] {
  return definitions.map((definition) => ({
    definition,
    value: counterValue(player, definition.id),
  }))
    .filter((row) => row.value > 0)
    .map((row) => ({ ...row, tone: counterTone(row.definition, row.value) }));
}

/*
  A seat carries badges only for the counters it actually holds, so most games
  show none and the three poison next to the four energy still land in a single
  glance. Badges are readouts only — the counter sheet opens from the seat's
  counters button.
*/
function CounterBadges({
  player,
  hidePoison = false,
  hideTax = false,
  onlyPoison = false,
}: {
  player: TrackerPlayer;
  /** Shared-life seats keep poison on the team chrome instead. */
  hidePoison?: boolean;
  /** Normal Magic formats have no commander tax. */
  hideTax?: boolean;
  /** Team chrome: only the shared poison pill. */
  onlyPoison?: boolean;
}) {
  const { t } = useTranslation();
  const rows = heldCounters(player).filter((row) => {
    if (onlyPoison) {
      return row.definition.id === 'poison';
    }
    if (hidePoison && row.definition.id === 'poison') {
      return false;
    }
    if (hideTax && row.definition.id === 'tax') {
      return false;
    }
    return true;
  });
  return (
    <>
      {rows.map(({ definition, value, tone }) => (
        <span
          key={definition.id}
          title={t('tracker.counterOn', {
            label: definition.label,
            name: player.name,
            value,
          })}
          aria-label={t('tracker.counterOn', {
            label: definition.label,
            name: player.name,
            value,
          })}
          /*
            Readouts rather than controls: pill-shaped and a size down from the
            buttons along the bottom. pointer-events-none so life taps pass
            through; only the counters button opens the sheet.
          */
          className={cx(
            plate,
            'pointer-events-none flex shrink-0 items-center gap-0.5 rounded-full border border-muted/20 px-1.5 py-0.5 font-mono text-[0.6rem] leading-none',
            tabletCounterBadgeClass(),
          )}
        >
          {definition.icon(11)}
          <span className={cx('tabular-nums', tone)}>{value}</span>
        </span>
      ))}
    </>
  );
}

function ChallengeSheet({
  pack,
  players,
  progress,
  onClaim,
  onClose,
}: {
  pack: ChallengePack;
  players: TrackerPlayer[];
  progress: Record<
    string,
    { points: number; completedChallengeIds: string[] }
  >;
  onClaim: (challengeId: string, participantId: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <section className="flex h-full w-full flex-col">
      <header className="mb-2 flex shrink-0 items-center justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-display truncate text-sm font-bold">
            {pack.name}
          </h4>
          <p className="text-muted truncate text-[0.65rem]">
            {t('tracker.challengesSubtitle')}
          </p>
        </div>
        <button
          type="button"
          aria-label={t('tracker.closeChallenges')}
          onClick={onClose}
          className="border-muted/25 text-muted hover:text-ink flex size-8 shrink-0 items-center justify-center rounded-full border tablet:size-12"
        >
          <X size={18} aria-hidden />
        </button>
      </header>
      <div className="mb-2 flex shrink-0 flex-wrap gap-1.5">
        {players.map((player) => (
          <Badge key={player.id}>
            {player.name} · {t('host.pts', { count: progress[player.id]?.points ?? 0 })}
          </Badge>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto landscape:grid-cols-2">
        {pack.challenges.map((challenge) => (
          <article
            key={challenge.id}
            className="border-muted/20 bg-hull/70 rounded-xl border p-3"
          >
            <div className="mb-1 flex items-start justify-between gap-2">
              <div>
                <h5 className="text-sm font-semibold">{challenge.name}</h5>
                <p className="text-muted text-xs">{challenge.description}</p>
              </div>
              <Badge tone={challenge.detectionMode === 'automatic' ? 'live' : undefined}>
                +{String(challenge.points)}
              </Badge>
            </div>
            <p className="text-muted mb-2 font-mono text-[0.6rem] tracking-wide uppercase">
              {challenge.detectionMode}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {players.map((player) => {
                const completed =
                  progress[player.id]?.completedChallengeIds.includes(
                    challenge.id,
                  ) ?? false;
                if (completed) {
                  return (
                    <span
                      key={player.id}
                      className="text-neon flex items-center gap-1 text-xs"
                    >
                      <Check size={12} aria-hidden />
                      {player.name}
                    </span>
                  );
                }
                if (challenge.detectionMode !== 'manual') {
                  return null;
                }
                return (
                  <Button
                    key={player.id}
                    size="sm"
                    variant="glass"
                    onClick={() => void onClaim(challenge.id, player.id)}
                  >
                    {t('tracker.claimFor', { name: player.name })}
                  </Button>
                );
              })}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function CounterSheet({
  player,
  disabled,
  dispatch,
  onClose,
  includeCommanderTax = true,
  turned = false,
}: {
  player: TrackerPlayer;
  disabled: boolean;
  dispatch: (action: TrackerAction) => void;
  onClose: () => void;
  includeCommanderTax?: boolean;
  /** Wide board: the sheet is turned, so it has the wide side to lay cards on. */
  turned?: boolean;
}) {
  const { t } = useTranslation();
  const counters = counterDefinitions(t).filter(
    (counter) => includeCommanderTax || counter.id !== 'tax',
  );
  return (
    <section className="flex h-full w-full flex-col">
      <header className="mb-3 flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-muted/20 pb-3">
        <h4 className="font-display min-w-0 text-xl leading-tight font-bold break-words">
          {t('tracker.countersTitle', { name: player.name })}
        </h4>
        <button
          type="button"
          aria-label={t('tracker.closeCounters')}
          onClick={onClose}
          className="border-muted/30 bg-hull/75 text-ink hover:border-neon/50 flex size-12 shrink-0 touch-manipulation items-center justify-center rounded-full border transition-transform"
        >
          <X size={24} aria-hidden />
        </button>
      </header>
      <div
        className={cx(
          'grid min-h-0 flex-1 content-center gap-2 overflow-y-auto',
          turned ? 'grid-cols-4' : 'grid-cols-2',
        )}
      >
        {counters.map((counter) => (
            <Counter
              key={counter.id}
              displayLabel={counter.label}
              artwork={COUNTER_ARTWORK[counter.id]}
              label={t('tracker.counterFor', {
                label: counter.label,
                name: player.name,
              })}
              value={counterValue(player, counter.id)}
              tone={counterTone(counter, counterValue(player, counter.id))}
              step={counter.step}
              maximum={counter.maximum}
              disabled={disabled}
              onChange={(delta) =>
                dispatch(counterAction(player.id, counter.id, delta))
              }
            >
              {counter.icon(24)}
            </Counter>
        ))}
      </div>
    </section>
  );
}

/*
  Only the largest single figure is shown, since that is the one racing the
  twenty-one that kills, and colour carries the warning so a glance across the
  table is enough. Which commander it came from is a tap away in the sheet.
*/
const COMMANDER_DAMAGE_WARN = 16;
const COMMANDER_DAMAGE_ALERT = 18;

function CommanderDamageChip({
  state,
  player,
  disabled,
  revealed = true,
  onOpen,
}: {
  state: TrackerState;
  player: TrackerPlayer;
  disabled: boolean;
  revealed?: boolean;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const worst = worstCommanderDamage(state, player);
  const value = worst?.value ?? 0;
  const { hidden, interactive } = commanderDamageChipState({
    revealed,
    damage: value,
  });
  return (
    <Chip
      title={
        worst
          ? t('tracker.highestCommanderDamage', {
              name: player.name,
              value,
              commander: worst.commander,
            })
          : t('tracker.noCommanderDamage', { name: player.name })
      }
      disabled={disabled}
      interactive={interactive}
      onClick={onOpen}
      className={cx(
        hidden && 'opacity-0',
        revealed && 'min-h-16 min-w-16 justify-center text-xl [&_svg]:size-8',
      )}
    >
      <Shield size={14} aria-hidden />
      <span
        className={cx(
          'tabular-nums',
          value >= COMMANDER_DAMAGE_ALERT
            ? 'text-danger font-bold'
            : value >= COMMANDER_DAMAGE_WARN
              ? 'text-warning font-bold'
              : '',
        )}
      >
        {value}
      </span>
    </Chip>
  );
}

function IconButton({
  title,
  active = false,
  revealed = true,
  disabled,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  /** Seat chrome from the dial; inactive icons hide until then. */
  revealed?: boolean;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  // Active designations remain visible and tappable without revealing the
  // inactive controls through the clock.
  const peek = active && !revealed;
  const hidden = !revealed && !active;
  const interactive = !hidden;
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      aria-hidden={hidden || undefined}
      tabIndex={interactive ? undefined : -1}
      disabled={disabled}
      onPointerDown={(event) => {
        if (interactive) {
          event.stopPropagation();
        }
      }}
      onClick={(event) => {
        if (!interactive) {
          return;
        }
        event.stopPropagation();
        onClick();
      }}
      className={cx(
        'flex shrink-0 touch-manipulation items-center justify-center rounded-lg text-sm transition-[width,height,opacity,transform] duration-200 motion-reduce:transition-none disabled:opacity-40',
        revealed ? 'size-16 [&>svg]:size-8' : 'size-9',
        tabletSeatIconClass(),
        interactive ? 'pointer-events-auto' : 'pointer-events-none',
        hidden && 'opacity-0',
        peek &&
          'border-0 bg-transparent text-warning shadow-none [&>svg]:fill-warning/35',
        revealed &&
          (active
            ? cx(plateGold, gilded, 'border')
            : cx(
                plate,
                'border-muted/25 text-muted hover:border-muted/45 hover:text-ink border',
              )),
      )}
    >
      {children}
    </button>
  );
}

/*
  Art identifies the seat at a glance, so it sits behind the whole card rather
  than spending any of the height the life counter needs. A scrim keeps the
  numbers readable in both themes, and a pair splits the card down the middle.

  A seat is far wider than an art crop, so cover trims the top and bottom. The
  focal point sits above centre because card art almost always frames the
  subject's head high, and an even crop decapitates it. The knocked-out skull is
  framed near the centre, with a slight upward nudge of its own.
*/
function CommanderArt({
  commanders,
  eliminated,
}: {
  commanders: Commander[];
  eliminated: boolean;
}) {
  const art = eliminated
    ? [
        {
          id: 'eliminated',
          artCropUri: ELIMINATED_ART,
          focus: 'object-[center_55%]',
        },
      ]
    : commanders
        .filter((commander) => commander.artCropUri)
        .map((commander) => ({ ...commander, focus: 'object-[center_15%]' }));
  if (art.length === 0) {
    return null;
  }
  return (
    <div className="pointer-events-none absolute inset-0 z-0" aria-hidden>
      <div className="flex size-full gap-px">
        {art.map((entry) => (
          <img
            key={entry.id}
            src={entry.artCropUri}
            alt=""
            decoding="sync"
            className={cx(
              'size-full min-w-0 flex-1 object-cover',
              entry.focus,
              !eliminated && 'brightness-[0.78] saturate-[1.35]',
            )}
          />
        ))}
      </div>
      <div className={cx('absolute inset-0', eliminated ? 'bg-void/45' : 'bg-black/35')} />
    </div>
  );
}

function DungeonButton({
  name,
  completed,
  started,
  active,
  revealed = true,
  disabled,
  onClick,
}: {
  name: string;
  completed: number;
  started: boolean;
  active: boolean;
  revealed?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const filled = Math.min(completed, DUNGEON_COUNT);
  const title = active
    ? t('tracker.dungeonInitiativeActive', {
        name,
        filled,
        total: DUNGEON_COUNT,
      })
    : t('tracker.dungeonInitiativeCompleted', {
        name,
        filled,
        total: DUNGEON_COUNT,
      });
  // Keep the dungeon available while the rest of the seat controls are hidden.
  const hasDungeonMarker = started || active || filled > 0;
  const peek = !revealed && hasDungeonMarker;
  const hidden = !revealed && !hasDungeonMarker;
  const interactive = !hidden;
  return (
    <button
      type="button"
      title={title}
      aria-label={t('tracker.dungeonInitiative', { name, title })}
      aria-pressed={active}
      aria-hidden={hidden || undefined}
      tabIndex={interactive ? undefined : -1}
      disabled={disabled}
      onPointerDown={(event) => {
        if (interactive) {
          event.stopPropagation();
        }
      }}
      onClick={(event) => {
        if (!interactive) {
          return;
        }
        event.stopPropagation();
        onClick();
      }}
      className={cx(
        'flex shrink-0 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-lg py-0.5 transition-[width,min-height,opacity,transform] duration-200 motion-reduce:transition-none disabled:opacity-40',
        revealed ? 'min-h-16 w-16 [&>svg]:size-8' : 'min-h-9 w-9',
        tabletDungeonButtonClass(),
        interactive ? 'pointer-events-auto' : 'pointer-events-none',
        hidden && 'opacity-0',
        peek &&
          (active
            ? 'border-0 bg-transparent text-warning shadow-none [&>svg]:fill-warning'
            : 'border-0 bg-transparent text-neon shadow-none [&>svg]:fill-neon/80'),
        revealed &&
          (active
            ? cx(
                plateGold,
                'border-warning/60 text-warning border shadow-[0_0_14px_-4px_var(--color-warning)] [&>svg]:fill-warning',
              )
            : cx(
                plate,
                'border-muted/25 text-muted hover:border-muted/45 hover:text-ink border',
              )),
      )}
    >
      <DungeonIcon size={20} />
      <span className="flex gap-0.5" aria-hidden>
        {Array.from({ length: DUNGEON_COUNT }, (_, index) => (
          <span
            key={index}
            className={cx(
              'size-1 rounded-full',
              index < filled
                ? active
                  ? 'bg-warning'
                  : 'bg-neon'
                : peek || revealed
                  ? 'bg-muted/35'
                  : 'bg-transparent',
            )}
          />
        ))}
      </span>
    </button>
  );
}

function lossPrompt(
  player: TrackerPlayer,
  state: TrackerState,
  t: TFunction,
): string {
  const cause = player.pendingLoss;
  const shared =
    (state.teamMode === 'two-headed-giant' ||
      state.teamMode === 'archenemy-commander') &&
    teamForPlayer(state, player.id).length > 1;
  const subject = shared ? t('tracker.thisTeam') : player.name;
  const lose = shared
    ? t('tracker.didTheyLose')
    : t('tracker.didLose', { name: player.name });
  if (cause?.type === 'poison') {
    return shared
      ? t('tracker.sharedPoisonPrompt', {
          subject,
          count: player.poison,
          lose,
        })
      : t('tracker.poisonPrompt', { name: player.name, count: player.poison });
  }
  if (cause?.type === 'hit') {
    return t('tracker.hitPrompt', {
      name: player.name,
      count: player.counters.hit,
    });
  }
  if (cause?.type === 'commander') {
    const source = commanderById(state, cause.commanderId);
    const damage = player.commanderDamage[cause.commanderId] ?? 0;
    const from =
      source == null
        ? t('tracker.anotherCommander')
        : source.commander.name === source.owner.name
          ? source.owner.name
          : `${source.owner.name}'s ${source.commander.name}`;
    return shared
      ? t('tracker.sharedCommanderPrompt', {
          subject,
          damage,
          from,
          lose,
        })
      : t('tracker.commanderPrompt', {
          name: player.name,
          damage,
          from,
        });
  }
  return shared
    ? t('tracker.sharedLifePrompt', { subject, life: player.life, lose })
    : t('tracker.lifePrompt', { name: player.name, life: player.life });
}

/**
 * One column per opponent so a pod fits across a phone lying flat. Portrait
 * keeps two columns rather than one tall list, which is what pushes the last
 * commander under the fold.
 */
function opponentGridClass(count: number): string {
  if (count <= 1) {
    return 'grid-cols-1';
  }
  if (count === 2) {
    return 'grid-cols-2';
  }
  if (count === 3) {
    return 'grid-cols-2 landscape:grid-cols-3';
  }
  if (count === 4) {
    return 'grid-cols-2 landscape:grid-cols-4';
  }
  return 'grid-cols-2 landscape:grid-cols-5';
}

function CommanderSheet({
  state,
  player,
  disabled,
  dispatch,
  onClose,
}: {
  state: TrackerState;
  player: TrackerPlayer;
  disabled: boolean;
  dispatch: (action: TrackerAction) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const opponents = commanderOpponents(state, player.id);
  const shared = teamForPlayer(state, player.id).length > 1;
  return (
    <section className="flex h-full w-full flex-col">
      <header className="mb-2 flex shrink-0 items-center justify-between gap-3">
        <h4 className="font-display truncate text-sm leading-tight font-bold">
          {shared
            ? t('tracker.sharedCommanderDamage')
            : t('tracker.commanderDamageOn', { name: player.name })}
        </h4>
        <button
          type="button"
          aria-label={t('tracker.closeCommanderDamage')}
          onClick={onClose}
          className="border-muted/25 text-muted hover:text-ink hover:border-muted/50 flex size-8 shrink-0 items-center justify-center rounded-full border transition tablet:size-12"
        >
          <X size={18} aria-hidden />
        </button>
      </header>
      <div
        className={cx(
          'grid min-h-0 flex-1 gap-2',
          opponentGridClass(opponents.length),
        )}
      >
        {opponents.map((other) => (
          <div key={other.id} className="flex min-h-0 flex-col gap-1">
            <p className="text-muted truncate text-center text-xs font-semibold">
              {other.name}
            </p>
            <div className="flex min-h-0 flex-1 flex-col gap-1.5">
              {other.commanders.map((commander) => (
                <CommanderTile
                  key={commander.id}
                  name={commander.name}
                  owner={other.name}
                  artCropUri={commander.artCropUri}
                  value={player.commanderDamage[commander.id] ?? 0}
                  disabled={disabled}
                  onChange={(delta) => {
                    dispatch({
                      type: 'commander',
                      commanderId: commander.id,
                      toId: player.id,
                      delta,
                    });
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/*
  The art is the label, so the whole tile is the control: a wide minus half, a
  wide plus half, and the running total between them. Names are dropped because
  players recognise their own commander art faster than they read a row.
*/
function CommanderTile({
  name,
  owner,
  artCropUri,
  value,
  disabled,
  onChange,
}: {
  name: string;
  owner: string;
  artCropUri?: string;
  value: number;
  disabled: boolean;
  onChange: (delta: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="border-muted/20 bg-void/60 relative min-h-16 flex-1 overflow-hidden rounded-xl border">
      {artCropUri ? (
        <img
          src={artCropUri}
          alt=""
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 size-full object-[center_15%] object-cover"
        />
      ) : (
        <span className="text-muted absolute inset-0 flex items-center justify-center">
          <Shield size={22} aria-hidden />
        </span>
      )}
      <div className="absolute inset-0 flex items-stretch">
        <button
          type="button"
          aria-label={t('tracker.removeCommanderDamage', { owner, name })}
          disabled={disabled || value <= 0}
          onClick={() => onChange(-1)}
          className="from-void/80 text-ink flex flex-1 items-center justify-center bg-gradient-to-r to-transparent transition active:from-void disabled:opacity-30"
        >
          <Minus size={22} aria-hidden />
        </button>
        <span
          className={cx(
            'font-display bg-void/70 pointer-events-none flex min-w-9 items-center justify-center text-xl font-bold tabular-nums',
            value > 0 ? 'text-neon' : 'text-muted',
          )}
        >
          {value}
        </span>
        <button
          type="button"
          aria-label={t('tracker.addCommanderDamage', { owner, name })}
          disabled={disabled}
          onClick={() => onChange(1)}
          className="from-void/80 text-ink flex flex-1 items-center justify-center bg-gradient-to-l to-transparent transition active:from-void disabled:opacity-30"
        >
          <Plus size={22} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export type Msg =
  | { type: 'action'; action: TrackerAction }
  | { type: 'first'; playerId?: string }
  | { type: 'undo' };

/*
  A short history rather than a full one: undo is there to walk back the stray
  tap that the match screen has no other way to fix, and a pod is never going to
  reach thirty steps back to find it. Standalone games do not persist undo, so a
  reload resumes them from where they stand. Shared event games
  retain this history on the server so transfers preserve undo.
*/
export const HISTORY_LIMIT = 30;

export type TrackerHistory = { present: TrackerState; past: TrackerState[] };

export function reduceHistory(
  history: TrackerHistory,
  message: Msg,
): TrackerHistory {
  if (message.type === 'undo') {
    const previous = history.past.at(-1);
    return previous
      ? { present: previous, past: history.past.slice(0, -1) }
      : history;
  }
  const present =
    message.type === 'first'
      ? message.playerId
        ? applyTrackerAction(history.present, {
            type: 'first',
            playerId: message.playerId,
          })
        : pickFirstPlayer(history.present)
      : applyTrackerAction(history.present, message.action);
  // An action the engine refused changes nothing, so it earns no history entry.
  if (present === history.present) {
    return history;
  }
  return {
    present,
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
  };
}

function restore(
  storageKey: string,
  players: Array<{ id: string; name: string }>,
  persist: boolean,
  startingLife = STARTING_LIFE,
  gameMode: GameMode = 'commander',
  rulesFormat: RulesFormat = 'commander',
): TrackerState {
  if (!persist) {
    removeStored(storageKey);
    return createTracker(players, Date.now(), {
      startingLife,
      gameMode,
      rulesFormat,
    });
  }
  const raw = readStored(storageKey);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as TrackerState;
      if (parsed.players?.length === players.length) {
        const resolvedFormat = parsed.rulesFormat ?? rulesFormat;
        return {
          ...parsed,
          gameMode: parsed.gameMode ?? gameMode,
          rulesFormat: resolvedFormat,
          teams: parsed.teams ?? null,
          teamMode: parsed.teamMode ?? null,
          archenemyId: parsed.archenemyId ?? null,
          emperorIds: parsed.emperorIds ?? [],
          starOrder: parsed.starOrder ?? [],
          assassinTargets: parsed.assassinTargets ?? {},
          assassinScores: parsed.assassinScores ?? {},
          assassinContractsReady: parsed.assassinContractsReady ?? false,
          pastSchemeIds: parsed.pastSchemeIds ?? [],
          treacheryRoles: parsed.treacheryRoles ?? {},
          treacheryIdentities: parsed.treacheryIdentities ?? {},
          treacheryUnveiled: parsed.treacheryUnveiled ?? [],
          treacheryRolesReady: parsed.treacheryRolesReady ?? false,
          schemeOrder: parsed.schemeOrder ?? [],
          currentSchemeId: parsed.currentSchemeId ?? null,
          activeSchemeIds: parsed.activeSchemeIds ?? [],
          dayNight: parsed.dayNight ?? null,
          dungeons: parsed.dungeons ?? {},
          completedDungeons: normalizeCompletedDungeons(
            parsed.completedDungeons,
          ),
          eliminations: parsed.eliminations ?? [],
          players: parsed.players.map((player) =>
            normalizePlayer(player, parsed.players, resolvedFormat),
          ),
        };
      }
    } catch {
      /* start fresh */
    }
  }
  return createTracker(players, Date.now(), {
    startingLife,
    gameMode,
    rulesFormat,
  });
}

function normalizePlayer(
  player: TrackerPlayer,
  roster: TrackerPlayer[],
  rulesFormat: RulesFormat,
): TrackerPlayer {
  const withCommanders = rulesFormat === 'commander';
  const commanders =
    withCommanders && player.commanders?.length > 0
      ? player.commanders
      : withCommanders
        ? defaultCommanders(player.id, player.name)
        : [];
  const commanderDamage: Record<string, number> = {};
  for (const [key, value] of Object.entries(player.commanderDamage ?? {})) {
    if (typeof value !== 'number') {
      continue;
    }
    if (commanders.some((row) => row.id === key)) {
      commanderDamage[key] = value;
      continue;
    }
    // Older snapshots keyed damage by the dealing player's id.
    if (roster.some((row) => row.id === key)) {
      commanderDamage[primaryCommanderId(key)] = value;
    }
  }
  const rosterIndex = roster.findIndex((row) => row.id === player.id);
  return {
    ...player,
    colorIndex:
      typeof player.colorIndex === 'number'
        ? player.colorIndex
        : Math.max(0, rosterIndex),
    minimumLife: player.minimumLife ?? player.life,
    poison: player.poison ?? 0,
    commanderTax: player.commanderTax ?? 0,
    counters: {
      ...emptySecondaryCounters(),
      ...(player.counters ?? {}),
    },
    enduringStory: player.enduringStory ?? false,
    cityBlessing: player.cityBlessing ?? false,
    commanders,
    commanderDamage,
    pendingLoss: player.pendingLoss ?? null,
    answeredCauses: player.answeredCauses ?? [],
  };
}

function normalizeCompletedDungeons(
  raw: TrackerState['completedDungeons'] | undefined,
): TrackerState['completedDungeons'] {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const next: TrackerState['completedDungeons'] = {};
  for (const [playerId, value] of Object.entries(raw)) {
    if (Array.isArray(value)) {
      next[playerId] = value;
    }
  }
  return next;
}
