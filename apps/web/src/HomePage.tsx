import { PendingCreation } from './PendingCreation';
import { readCreation, rememberCreation, type Creation } from './event-creation';
import { createPlayerScope } from './player-sessions';
import { ServerReady } from './server-ready';
import { historyChanged, historyFailed, pendingGames, syncGames } from './quick-history';
import { useContext, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ASSASSIN_POD_SIZES,
  LIMITED_MODES,
  TREACHERY_POD_SIZES,
  buildFallbackCommanderSelection,
  defaultLimitedTablePlan,
  eventTablePolicy,
  type TableLayout,
  type AssassinPodSize,
  type EventOperationMode,
  type GameMode,
  type LimitedEventModeConfig,
  type Playgroup,
  type PlaygroupOverview,
  type RulesFormat,
  type SeriesLength,
  type TournamentFormat,
  type TreacheryPodSize,
} from '@podyguard/shared';
import { Check, Play, QrCode, Radio } from 'lucide-react';
import {
  ApiError,
  createEvent,
  getPlaygroupOverview,
  listMyPlaygroups,
  loadAccountSession,
  loadPreferredPlaygroupId,
  savePreferredPlaygroupId,
} from './api';
import { emptySeatCommanders } from './CommanderSeatPickers';
import { activeMatchPath } from './active-match';
import { LimitedTablePlanner, TablePlanner } from './limited/TablePlanner';
import { SavedPlayersShortcut } from './SavedPlayersPage';
import { InvitationPlanningFields } from './game-nights/InvitationPlanningFields';
import { createNight } from './game-nights/api';
import { rememberRecentEvent } from './recent-events';
import { clearEventSetupDraft, loadEventSetupDraft, saveEventSetupDraft, type EventSetupDraft } from './event-setup-draft';
import {
  defaultHostLimitedConfigs,
  limitedConfigsForEventCreate,
} from './event-mode';
import {
  baseModeFromGameMode,
  baseModeRequiresCommander,
  CONSTRUCTED_BASE_MODES,
  defaultSeatNames,
  isCommanderEnabled,
  loadMatchConfig,
  resolveConstructedMode,
  saveMatchConfig,
  seatCountForMode,
  seatCountsForMode,
  type ConstructedBaseMode,
} from './match-config';
import { Button } from './ui/Button';
import { Field } from './ui/Field';
import { Panel } from './ui/Panel';
import { InfoTip } from './ui/InfoTip';
import { QrScannerDialog } from './ui/QrScannerDialog';
import { ThemeToggleCorner } from './ui/ThemeToggle';
import { cx } from './ui/cx';
import {
  LimitedFormatTiles,
  LimitedPodSize,
  LimitedTimingControls,
  focusedHostLimitedConfig,
  patchHostLimitedConfig,
  selectExclusiveHostLimitedMode,
} from './limited/LimitedFormatPicker';
import {
  createLocalLimitedSession,
  cohortSizeForMode,
  defaultLocalLimitedConfig,
  loadLocalLimitedConfig,
  loadLocalLimitedSession,
  localLimitedSessionActive,
  saveLocalLimitedConfig,
  type LocalLimitedConfig,
} from './limited/local-limited';

type HomeTab = 'play' | 'host' | 'scan';
type FormatTab = 'constructed' | 'limited';

export function HomePage() {
  const serverReady = useContext(ServerReady);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const homeState = useLocation().state as {
    staleJoin?: boolean;
    homeTab?: HomeTab;
    formatTab?: FormatTab;
    resumeSetup?: boolean;
  } | null;
  const staleJoin = homeState?.staleJoin === true;
  const [ongoingMatch, setOngoingMatch] = useState(activeMatchPath);
  const navigationType = useNavigationType();
  const [resumeSetup] = useState(() => homeState?.resumeSetup === true && navigationType !== 'POP');
  const [tab, setTab] = useState<HomeTab | null>(() => resumeSetup ? homeState?.homeTab ?? 'play' : null);
  const [formatTab, setFormatTab] = useState<FormatTab | null>(() => resumeSetup ? homeState?.formatTab ?? 'constructed' : null);
  const setupCard = useRef<HTMLDivElement>(null);
  const [accountSession] = useState(() => loadAccountSession());
  const owner = accountSession?.account.id;
  const [creation, setCreation] = useState(() => readCreation(owner));
  const [storedDraft] = useState(() => loadEventSetupDraft(owner));
  const [draftKey, setDraftKey] = useState(() => storedDraft?.creationKey ?? createPlayerScope());
  const [draftPrompt, setDraftPrompt] = useState(() => Boolean(storedDraft));
  const [draftSaved, setDraftSaved] = useState<boolean | null>(null);
  const [steps, setSteps] = useState(() => ({
    rules: resumeSetup, mode: resumeSetup, seats: resumeSetup, limited: resumeSetup, style: resumeSetup,
  }));
  function resetSteps() {
    setSteps({ rules: false, mode: false, seats: false, limited: false, style: false });
  }
  const [scannerOpen, setScannerOpen] = useState(false);
  const [name, setName] = useState('');
  const [allowThreePods, setAllowThreePods] = useState(true);
  const [allowFivePods, setAllowFivePods] = useState(true);
  const [hostPin, setHostPin] = useState('');
  const [tableCount, setTableCount] = useState('8');
  const [tableLayouts, setTableLayouts] = useState<TableLayout[] | null>(null);
  const [playBaseMode, setPlayBaseMode] = useState<ConstructedBaseMode>(() =>
    baseModeFromGameMode(loadMatchConfig().gameMode),
  );
  const [playCommander, setPlayCommander] = useState(() => {
    const saved = loadMatchConfig();
    return isCommanderEnabled(saved.gameMode, saved.rulesFormat);
  });
  const [hostBaseMode, setHostBaseMode] =
    useState<ConstructedBaseMode>('multiplayer');
  const [hostCommander, setHostCommander] = useState(true);
  const playResolved = resolveConstructedMode(playBaseMode, playCommander);
  const hostResolved = resolveConstructedMode(hostBaseMode, hostCommander);
  const gameMode = hostResolved.gameMode;
  const [commanderPodSize, setCommanderPodSize] = useState(4);
  const [preferredPodSize, setPreferredPodSize] = useState<TreacheryPodSize>(4);
  const [assassinPodSize, setAssassinPodSize] = useState<AssassinPodSize>(5);
  const [multiplayerPodSize, setMultiplayerPodSize] = useState(4);
  const [lifetimeHours, setLifetimeHours] = useState('24');
  const [tournamentFormat, setTournamentFormat] =
    useState<TournamentFormat | null>(null);
  const [operationMode, setOperationMode] =
    useState<EventOperationMode>('ROLLING');
  const [tournamentMatchSize, setTournamentMatchSize] = useState(2);
  const [defaultBestOf, setDefaultBestOf] = useState<SeriesLength>(1);
  const [finalBestOf, setFinalBestOf] = useState<SeriesLength>(3);
  const [swissRounds, setSwissRounds] = useState('3');
  const [limitedConfigs, setLimitedConfigs] = useState<LimitedEventModeConfig[]>(
    () => defaultHostLimitedConfigs(),
  );
  const [playLimited, setPlayLimited] = useState<LocalLimitedConfig>(() =>
    loadLocalLimitedConfig(),
  );
  const ongoingLimited = localLimitedSessionActive(loadLocalLimitedSession());
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Account & Playgroup state for authenticated hosts
  const [failedUpload, setFailedUpload] = useState(historyFailed);
  const [pending, setPending] = useState(pendingGames);
  useEffect(() => {
    const refresh = () => { setPending(pendingGames()); setFailedUpload(historyFailed()); };
    window.addEventListener(historyChanged, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(historyChanged, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const [playgroups, setPlaygroups] = useState<Playgroup[]>([]);
  const [selectedPlaygroupId, setSelectedPlaygroupId] = useState<string | null>(null);
  const [playgroupStatus, setPlaygroupStatus] = useState<'loading' | 'ready' | 'unavailable'>(
    accountSession?.token ? 'loading' : 'ready',
  );
  const [playgroupOverview, setPlaygroupOverview] =
    useState<PlaygroupOverview | null>(null);
  const chosenGroup = useRef<string | null | undefined>(undefined);
  const [planInvitation, setPlanInvitation] = useState(false);
  const [invitationStartsAt, setInvitationStartsAt] = useState('');
  const [invitationLocation, setInvitationLocation] = useState('');
  const [invitedGuestIds, setInvitedGuestIds] = useState<string[] | null>(null);
  const effectiveInvitedIds = invitedGuestIds ?? playgroupOverview?.guests.slice(0, 100).map(row => row.guest.id) ?? [];
  const [showReturningSuggestions, setShowReturningSuggestions] =
    useState(true);
  const [selectedLocalGuestIds, setSelectedLocalGuestIds] = useState<string[]>(
    [],
  );

  function applyEventDraft(draft: EventSetupDraft) {
    setFormatTab(draft.formatTab);
    setName(draft.name);
    setTableCount(draft.tableCount);
    setTableLayouts(draft.tableLayouts);
    setAllowThreePods(draft.allowThreePods);
    setAllowFivePods(draft.allowFivePods);
    setHostBaseMode(draft.hostBaseMode);
    setHostCommander(draft.hostCommander);
    setCommanderPodSize(draft.commanderPodSize);
    setPreferredPodSize(draft.preferredPodSize);
    setAssassinPodSize(draft.assassinPodSize);
    setMultiplayerPodSize(draft.multiplayerPodSize);
    setLifetimeHours(draft.lifetimeHours);
    setTournamentFormat(draft.tournamentFormat);
    setOperationMode(draft.operationMode);
    setTournamentMatchSize(draft.tournamentMatchSize);
    setDefaultBestOf(draft.defaultBestOf);
    setFinalBestOf(draft.finalBestOf);
    setSwissRounds(draft.swissRounds);
    setLimitedConfigs(draft.limitedConfigs);
    setSelectedLocalGuestIds([]);
    if (draft.selectedPlaygroupId !== selectedPlaygroupId) setPlaygroupOverview(null);
    setPlanInvitation(draft.planInvitation);
    setInvitationLocation(draft.invitationLocation);
    setInvitationStartsAt(draft.invitationStartsAt);
    setInvitedGuestIds(draft.invitedGuestIds);
    setSelectedPlaygroupId(draft.selectedPlaygroupId);
    chosenGroup.current = draft.selectedPlaygroupId;
    setShowReturningSuggestions(draft.showReturningSuggestions);
    setSteps(draft.steps);
  }

  useEffect(() => {
    if (creation || draftPrompt || tab !== 'host' || !formatTab || busy || (!steps.rules && !steps.limited)) return;
    setDraftSaved(saveEventSetupDraft(owner, {
      version: 1, creationKey: draftKey, formatTab, steps, name, tableCount, planInvitation,
      invitationStartsAt, invitationLocation, invitedGuestIds,
      tableLayouts, allowThreePods, allowFivePods, hostBaseMode, hostCommander, commanderPodSize,
      preferredPodSize, assassinPodSize, multiplayerPodSize, lifetimeHours, tournamentFormat,
      operationMode, tournamentMatchSize, defaultBestOf, finalBestOf, swissRounds, limitedConfigs,
      selectedPlaygroupId, showReturningSuggestions,
    }));
  }, [draftKey, creation, owner, busy, draftPrompt, steps, planInvitation, invitationStartsAt, invitationLocation, invitedGuestIds,
    tab, formatTab, name, tableCount, tableLayouts, allowThreePods, allowFivePods,
    hostBaseMode, hostCommander, commanderPodSize, preferredPodSize, assassinPodSize,
    multiplayerPodSize, lifetimeHours, tournamentFormat, operationMode, tournamentMatchSize,
    defaultBestOf, finalBestOf, swissRounds, limitedConfigs, selectedPlaygroupId, showReturningSuggestions]);

  useEffect(() => {
    if (!accountSession?.token || !serverReady) return;
    setPlaygroupStatus('loading');
    let cancelled = false;
    void listMyPlaygroups(accountSession.token)
      .then(({ playgroups: list }) => {
        if (cancelled) return;
        setPlaygroups(list);
        const preferred = loadPreferredPlaygroupId();
        const chosen =
          (preferred && list.some((pg) => pg.id === preferred)
            ? preferred
            : null) ??
          list[0]?.id ??
          null;
        if (chosenGroup.current === undefined) {
          setSelectedPlaygroupId(chosen);
          chosenGroup.current = chosen;
        }
        setPlaygroupStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setPlaygroupStatus('unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [accountSession?.token, serverReady]);

  useEffect(() => {
    if (!selectedPlaygroupId || !accountSession || !serverReady || playgroupStatus !== 'ready') return;
    let cancelled = false;
    void getPlaygroupOverview(accountSession.token, selectedPlaygroupId)
      .then(({ overview }) => { if (!cancelled) setPlaygroupOverview(overview); })
      .catch(() => { if (!cancelled) setPlaygroupOverview(null); });
    return () => { cancelled = true; };
  }, [selectedPlaygroupId, accountSession, serverReady, playgroupStatus]);

  function onChoosePlaygroup(pgId: string | null) {
    if (pgId === selectedPlaygroupId) return;
    setSelectedLocalGuestIds([]);
    setSelectedPlaygroupId(pgId);
    chosenGroup.current = pgId;
    setPlaygroupOverview(null);
    setInvitedGuestIds(null);
    savePreferredPlaygroupId(pgId);
  }

  function applyLastPlaygroupEventSetup() {
    const last = playgroupOverview?.lastEventConfig;
    if (!last) return;
    setName(last.name);
    setTableCount(String(last.tableCount));
    setTableLayouts(last.tableLayouts ?? null);
    setAllowThreePods(last.allowThreePods);
    setAllowFivePods(last.allowFivePods);
    setLifetimeHours(String(last.lifetimeHours));
    setOperationMode(last.operationMode);
    setShowReturningSuggestions(last.showReturningPlayerSuggestions);
    const base = baseModeFromGameMode(last.gameMode);
    const cmdOn = isCommanderEnabled(last.gameMode, last.rulesFormat);
    setHostCommander(cmdOn);
    setHostBaseMode(base);
    if (last.gameMode === 'commander') {
      setCommanderPodSize(last.preferredPodSize);
    } else if (last.gameMode === 'multiplayer') {
      setMultiplayerPodSize(last.preferredPodSize);
    }
  }

  function toggleLocalGuestSelection(guestId: string) {
    setSelectedLocalGuestIds((current) => {
      const next = current.includes(guestId)
        ? current.filter((id) => id !== guestId)
        : [...current, guestId];
      if (next.length >= 2) {
        setTrackerSeats(seatCountForMode(playResolved.gameMode, next.length));
      }
      return next;
    });
  }
  const [previousSetup] = useState(loadMatchConfig);
  const reuseSetup = !ongoingMatch && !resumeSetup &&
    (!previousSetup.historyOwnerId || previousSetup.historyOwnerId === owner) &&
    (!previousSetup.playgroupId || !!previousSetup.historyOwnerId) &&
    (previousSetup.commanders.some(seat => seat.length > 0) ||
      defaultSeatNames(previousSetup.seatCount).some((name, i) => previousSetup.names[i] && previousSetup.names[i] !== name));
  const [trackerSeats, setTrackerSeats] = useState(() => {
    const saved = previousSetup;
    return seatCountForMode(
      resolveConstructedMode(
        baseModeFromGameMode(saved.gameMode),
        isCommanderEnabled(saved.gameMode, saved.rulesFormat),
      ).gameMode,
      saved.seatCount,
    );
  });
  const trackerSeatOptions = seatCountsForMode(playResolved.gameMode);
  const eventPodSize =
    gameMode === 'commander'
      ? commanderPodSize
      : gameMode === 'treachery'
        ? preferredPodSize
        : gameMode === 'assassin'
          ? assassinPodSize
          : gameMode === 'multiplayer'
            ? multiplayerPodSize
            : gameMode === 'duel' ||
                gameMode === 'duel-commander' ||
                gameMode === 'brawl'
              ? 2
              : gameMode === 'emperor'
                ? 6
                : gameMode === 'star'
                  ? 5
                  : 4;
  const tournamentEligible =
    gameMode !== 'two-headed-giant' &&
    gameMode !== 'archenemy-commander' &&
    gameMode !== 'emperor';
  const hostLimited = focusedHostLimitedConfig(limitedConfigs);
  const suggestedName = t(`home.eventNameExamples.${formatTab === 'limited'
    ? hostLimited?.mode ?? 'BOOSTER_DRAFT'
    : gameMode}`);
  const limitedEnabled = limitedConfigs.some((config) => config.enabled);

  function selectTab(next: HomeTab) {
    // Don't silently attach a playgroup if the host began setting up before the list arrived.
    if (next === 'host' && chosenGroup.current === undefined) chosenGroup.current = null;
    if (next !== tab) {
      setFormatTab(null);
      resetSteps();
    }
    setTab(next);
    setError(null);
  }

  function pickPlayBaseMode(base: ConstructedBaseMode) {
    if (baseModeRequiresCommander(base) && !playCommander) {
      return;
    }
    setPlayBaseMode(base);
    const next = resolveConstructedMode(base, playCommander);
    const defaultCommanderSeats = next.gameMode === 'commander' && (!steps.mode || playResolved.gameMode !== 'commander');
    setSteps(current => ({ ...current, mode: true, seats: next.gameMode === 'commander' || seatCountsForMode(next.gameMode).length === 1 }));
    setTrackerSeats((seats) => defaultCommanderSeats ? 4 : seatCountForMode(next.gameMode, seats));
  }

  function pickHostBaseMode(base: ConstructedBaseMode) {
    if (baseModeRequiresCommander(base) && !hostCommander) {
      return;
    }
    setHostBaseMode(base);
    setSteps(current => ({ ...current, mode: true }));
  }

  function setPlayCommanderToggle(on: boolean) {
    const base =
      !on && baseModeRequiresCommander(playBaseMode) ? 'duel' : playBaseMode;
    if (base !== playBaseMode) {
      setPlayBaseMode(base);
    }
    setPlayCommander(on);
    setSteps(current => ({ ...current, rules: true, mode: false, seats: false }));
    const next = resolveConstructedMode(base, on);
    setTrackerSeats((seats) => seatCountForMode(next.gameMode, seats));
    scrollToSetupCard();
  }

  function setHostCommanderToggle(on: boolean) {
    if (!on && baseModeRequiresCommander(hostBaseMode)) {
      setHostBaseMode('duel');
    }
    setHostCommander(on);
    setSteps(current => ({ ...current, rules: true, mode: false, style: false }));
    scrollToSetupCard();
  }

  function scrollToSetupCard() {
    const card = setupCard.current;
    window.requestAnimationFrame(() => {
      card?.scrollIntoView?.({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    });
  }

  function startTracker() {
    setError(null);
    const config = loadMatchConfig();
    const chosenGuests = (playgroupOverview?.guests ?? []).filter((g) =>
      selectedLocalGuestIds.includes(g.guest.id),
    );
    const includeMe = accountSession && selectedPlaygroupId && selectedLocalGuestIds.includes('me') &&
      !chosenGuests.some(entry => entry.guest.linkedUserAccountId === accountSession.account.id);
    const chosenCount = chosenGuests.length + (includeMe ? 1 : 0);
    const seatCount =
      chosenCount >= 2
        ? seatCountForMode(playResolved.gameMode, chosenCount)
        : trackerSeats;
    if (chosenCount > seatCount) {
      setError('Too many saved players for this format.');
      return;
    }
    const returningToSetup = resumeSetup && !chosenCount && (!config.historyOwnerId || config.historyOwnerId === accountSession?.account.id);
    const names = defaultSeatNames(Math.max(seatCount, 8)).map(
      (name, index) => returningToSetup ? config.names[index] ?? name : name,
    );
    const commanders = emptySeatCommanders(Math.max(seatCount, 8)).map(
      (seat, index) => returningToSetup ? config.commanders[index] ?? seat : seat,
    );
    const seatIdentities: Array<{
      guestProfileId?: string;
      userAccountId?: string;
      savedDeckProfileId?: string;
      bracket?: number;
    } | null> = Array.from({ length: Math.max(seatCount, 8) }, () => null);
    let resolvedPoolId = config.poolId;

    for (let i = 0; i < Math.min(chosenGuests.length, seatCount); i += 1) {
      const entry = chosenGuests[i]!;
      names[i] = entry.guest.displayName;
      const preferredDeck =
        entry.savedDecks.find((d) => d.preferred) ?? entry.savedDecks[0];
      if (preferredDeck) {
        const deckCommanders =
          preferredDeck.commanders.length > 0
            ? preferredDeck.commanders
            : preferredDeck.commanderName
              ? [
                  buildFallbackCommanderSelection({
                    commanderName: preferredDeck.commanderName,
                    commanderScryfallId: preferredDeck.commanderScryfallId,
                  }),
                ]
              : [];
        commanders[i] = deckCommanders;
        if (i === 0 && preferredDeck.poolId) {
          resolvedPoolId = preferredDeck.poolId;
        }
        seatIdentities[i] = {
          guestProfileId: entry.guest.id,
          savedDeckProfileId: preferredDeck.id,
          bracket: preferredDeck.bracket,
        };
      } else {
        seatIdentities[i] = {
          guestProfileId: entry.guest.id,
        };
      }
    }

    if (includeMe && accountSession) {
      names[chosenGuests.length] = accountSession.account.displayName;
      seatIdentities[chosenGuests.length] = { userAccountId: accountSession.account.id };
    }
    saveMatchConfig({
      ...config,
      gameMode: playResolved.gameMode,
      rulesFormat: playResolved.rulesFormat,
      seatCount,
      poolId: resolvedPoolId,
      names,
      commanders,
      playgroupId:
        chosenCount > 0 ? (selectedPlaygroupId ?? undefined) : returningToSetup ? config.playgroupId : undefined,
      historyOwnerId: chosenCount ? accountSession?.account.id : returningToSetup ? config.historyOwnerId : undefined,
      seatIdentities: chosenCount > 0 ? seatIdentities : returningToSetup ? config.seatIdentities : undefined,
    });
    void navigate('/match-config');
  }

  function updatePlayLimited(patch: Partial<LocalLimitedConfig>) {
    setPlayLimited((current) => {
      const mode = patch.mode ?? current.mode;
      const defaults = defaultLocalLimitedConfig(mode);
      const playerCount = cohortSizeForMode(mode, patch.playerCount ?? current.playerCount);
      const next: LocalLimitedConfig =
        patch.mode && patch.mode !== current.mode
          ? defaults
          : {
              ...current,
              ...patch,
              mode,
              playerCount,
              totalRounds: 'AUTO',
              tablePlan: playerCount !== current.playerCount ? defaultLimitedTablePlan(playerCount, mode !== 'SEALED') : patch.tablePlan ?? current.tablePlan,
              names: defaultSeatNames(Math.max(playerCount, 8)).map(
                (name, index) => current.names[index] ?? name,
              ),
            };
      saveLocalLimitedConfig(next);
      return next;
    });
  }

  function startLocalLimited() {
    setError(null);
    try {
      const automatic = { ...playLimited, totalRounds: 'AUTO' as const };
      const config = playLimited.tablePlan
        ? { ...automatic, tablePlan: { ...playLimited.tablePlan, draft: playLimited.tablePlan.draft.slice(0, 1) } }
        : automatic;
      createLocalLimitedSession(config);
      saveLocalLimitedConfig(config);
      void navigate('/limited');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Invalid table layout.');
    }
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (busy || draftPrompt || creation || (planInvitation && !serverReady) ||
        (serverReady && playgroupStatus === 'loading')) return;
    setError(null);
    if (formatTab === 'limited' && !limitedEnabled) {
      setError(t('home.limitedEnableOne'));
      return;
    }
    setBusy(true);
    try {
      const isLimited = formatTab === 'limited';
      const createMode: GameMode = isLimited ? 'commander' : gameMode;
      const rulesFormat: RulesFormat = isLimited
        ? 'commander'
        : hostResolved.rulesFormat;
      const options: NonNullable<Parameters<typeof createEvent>[3]> = {
        tableLayouts: isLimited ? undefined : tableLayouts ?? undefined,
        gameMode: createMode,
        rulesFormat,
        allowThreePods: !isLimited && createMode === 'commander' ? allowThreePods : undefined,
        allowFivePods: !isLimited && createMode === 'commander' ? allowFivePods : undefined,
        preferredPodSize: isLimited ? 4 : eventPodSize,
        lifetimeHours: Number(lifetimeHours),
        operationMode: isLimited ? 'ROLLING' : operationMode,
        tournamentFormat:
          !isLimited &&
          tournamentEligible &&
          operationMode === 'ROLLING'
            ? tournamentFormat ?? undefined
            : undefined,
        tournamentOptions:
          !isLimited &&
          tournamentEligible &&
          operationMode === 'ROLLING' &&
          tournamentFormat
            ? {
                matchSize: tournamentMatchSize,
                defaultBestOf,
                finalBestOf:
                  tournamentFormat === 'single-elimination'
                    ? finalBestOf
                    : defaultBestOf,
                swissRounds:
                  tournamentFormat === 'swiss'
                    ? Math.max(1, Number(swissRounds) || 1)
                    : undefined,
              }
            : undefined,
        limitedModeConfigs: limitedConfigsForEventCreate(
          isLimited,
          limitedConfigs.map(config => ({ ...config, totalRounds: 'AUTO' as const, tablePlan: config.enabled ? config.tablePlan ?? defaultLimitedTablePlan(
            config.preferredCohortSize ?? config.minCohortSize, config.mode !== 'SEALED') : undefined })),
        ),
        playgroupId: selectedPlaygroupId ?? undefined,
        showReturningPlayerSuggestions: showReturningSuggestions,
      };
      if (planInvitation) {
        if (!accountSession?.token || !selectedPlaygroupId || playgroupOverview?.playgroup.id !== selectedPlaygroupId || !effectiveInvitedIds.length) {
          throw new Error(t('invitationPlan.chooseGroup'));
        }
        const { playgroupId: _groupId, accountToken: _accountToken, ...eventSetup } = options;
        const { night } = await createNight(selectedPlaygroupId, accountSession.token, {
          name: name.trim() || suggestedName, startsAt: new Date(invitationStartsAt).toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, location: invitationLocation.trim(),
          seatTarget: Math.max(2, effectiveInvitedIds.length), agreement: {},
          invitedGuestIds: effectiveInvitedIds, eventSetup: { ...eventSetup, tableCount: Number(tableCount) },
        });
        rememberRecentEvent(`/nights/${night.id}`, night.name);
        clearEventSetupDraft(owner);
        void navigate(`/nights/${night.id}`);
        return;
      }
      const pending: Creation = {
        key: draftKey, name: name.trim() || suggestedName, tableCount: Number(tableCount),
        options, attempted: false,
      };
      const existing = readCreation(owner);
      if (existing) {
        setHostPin('');
        setCreation(existing);
      } else {
        rememberCreation(owner, pending);
        setCreation(pending);
      }
      setBusy(false);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : caught instanceof Error ? caught.message : t('common.errors.createEvent'),
      );
      setBusy(false);
    }
  }

  function onLookup(event: FormEvent) {
    event.preventDefault();
    const code = joinCode.trim();
    if (!code) {
      setError(t('common.errors.enterJoinCode'));
      return;
    }
    void navigate(`/e/${code}`);
  }

  const invitationFields = <InvitationPlanningFields enabled={planInvitation} onEnabled={setPlanInvitation}
    signedIn={Boolean(accountSession?.token)} playgroup={playgroupOverview} invitedIds={effectiveInvitedIds}
    onInvitedIds={setInvitedGuestIds} startsAt={invitationStartsAt} onStartsAt={setInvitationStartsAt}
    location={invitationLocation} onLocation={setInvitationLocation} />;

  const createButton = (
    <Button type="submit" size="lg" block disabled={busy || (formatTab === 'limited' && !limitedEnabled)
      || (serverReady ? playgroupStatus === 'loading' : planInvitation)}>
      {busy ? t('common.creating') : planInvitation ? t('invitationPlan.create')
        : t(serverReady ? 'home.createEvent' : 'sync.queue')}
    </Button>
  );
  const draftNotice = (
    <p role="status" className="mb-3 text-sm text-muted">
      {draftSaved !== null && t(draftSaved ? 'homeDraft.saved' : 'homeDraft.temporary')}
      {!serverReady && <span className="block">{t('homeDraft.waitingForServer')}</span>}
    </p>
  );
  const hostPlaygroupPicker = (
    <div role="group" aria-label={t('home.playgroup.title')} className="border-muted/20 bg-void/40 mb-4 rounded-xl border p-3">
      <p className="text-muted mb-2 text-xs font-medium tracking-wider uppercase">
        {t('home.playgroup.title')}
      </p>
      {playgroupStatus === 'loading' ? (
        <p role="status" className="text-muted text-sm">{t('home.playgroup.loading')}</p>
      ) : playgroupStatus === 'unavailable' ? (
        <p role="status" className="text-muted text-sm">{t('home.playgroup.unavailable')}</p>
      ) : playgroups.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-muted text-sm">{t('home.playgroup.hint')}</p>
          <div className="flex flex-wrap gap-1.5">
            {playgroups.map((pg) => (
              <button
                key={pg.id}
                type="button"
                aria-pressed={selectedPlaygroupId === pg.id}
                onClick={() => void onChoosePlaygroup(pg.id)}
                className={cx(
                  'min-h-11 rounded-xl border px-3 py-1.5 text-sm font-semibold transition',
                  selectedPlaygroupId === pg.id
                    ? 'border-neon bg-neon/15 text-neon'
                    : 'border-muted/20 text-muted hover:border-muted/40',
                )}
              >
                {pg.name}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={selectedPlaygroupId === null}
              onClick={() => void onChoosePlaygroup(null)}
              className={cx(
                'min-h-11 rounded-xl border px-3 py-1.5 text-sm font-semibold transition',
                selectedPlaygroupId === null
                  ? 'border-neon bg-neon/15 text-neon'
                  : 'border-muted/20 text-muted hover:border-muted/40',
              )}
            >
              {t('home.playgroup.none')}
            </button>
          </div>
          {selectedPlaygroupId ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="text-muted flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  className="accent-neon"
                  checked={showReturningSuggestions}
                  onChange={(e) =>
                    setShowReturningSuggestions(e.target.checked)
                  }
                />
                {t('home.playgroup.returning')}
              </label>
              {formatTab === 'constructed' && playgroupOverview?.lastEventConfig ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={applyLastPlaygroupEventSetup}
                >
                  {t('home.playgroup.reuse')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-muted text-sm">
          {accountSession ? t('home.playgroup.empty') : t('home.playgroup.signedOut')}{' '}
          <Link to="/account" className="text-neon underline">
            {t(accountSession ? 'home.playgroup.manage' : 'home.playgroup.signIn')}
          </Link>
        </p>
      )}
    </div>
  );

  return (
    <>
      <ThemeToggleCorner onActiveMatchChange={() => setOngoingMatch(activeMatchPath())} />
      {pending > 0 && <p role="status" className="mb-3 rounded-xl border border-warning/40 p-3 text-xs">
        {t('sync.history', { count: pending })} {failedUpload && t('sync.check')}
        <button className="ml-2 text-neon underline" onClick={() => void syncGames()}>{t('sync.retry')}</button>
      </p>}
      <header className="mb-1">
        <h1 className="font-display text-3xl leading-[1.05] font-bold tracking-tight text-balance sm:text-4xl">
          {t('home.taglineBefore')}{' '}
          <span className="from-beam via-neon to-plasma bg-gradient-to-r bg-clip-text text-transparent">
            {t('home.taglineHighlight')}
          </span>
          {t('home.taglineAfter')}
        </h1>
      </header>

      <SavedPlayersShortcut />

      <div
        role="tablist"
        aria-label={t('home.menu')}
        className="border-muted/20 mb-3 grid grid-cols-3 gap-1 rounded-2xl border bg-hull/50 p-1"
      >
        {(
          [
            { id: 'play', label: t('home.startPlaying'), icon: Play },
            { id: 'host', label: t('home.hostEvent'), icon: Radio },
            { id: 'scan', label: t('home.scanQr'), icon: QrCode },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => selectTab(item.id)}
              className={cx(
                'flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-center transition sm:flex-row sm:gap-1.5 sm:px-2',
                selected
                  ? 'bg-neon/15 text-neon shadow-[0_0_24px_-12px_var(--color-neon)]'
                  : 'text-muted hover:text-ink',
              )}
            >
              <Icon size={16} aria-hidden className="shrink-0" />
              <span className="font-display text-[0.7rem] leading-tight font-semibold sm:text-xs">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'play' && !formatTab && reuseSetup && (
        <Link to="/match-config" className="text-neon flex min-h-11 items-center justify-center rounded-xl border border-neon/30 text-sm font-semibold">
          {t('connection.reuse', { count: previousSetup.seatCount })}
        </Link>
      )}
      {creation && (tab === 'host' || !tab) && (
        <PendingCreation owner={owner} creation={creation} initialPin={hostPin}
          onEdit={() => {
            setTab('host');
            if (draftPrompt && storedDraft) applyEventDraft(storedDraft);
            setDraftPrompt(false);
            setDraftKey(createPlayerScope());
            setCreation(null);
          }} />
      )}
      {tab === 'host' && !creation && draftPrompt && storedDraft ? <div role="group" aria-label={t('homeDraft.title')} className="mb-3 rounded-xl border border-neon/40 bg-hull p-4">
        <p className="font-semibold">{t('homeDraft.title')}</p>
        <p className="text-muted mt-1 text-sm">{t('homeDraft.message')}</p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={() => { applyEventDraft(storedDraft); setDraftPrompt(false); }}>{t('homeDraft.resume')}</Button>
          <Button size="sm" variant="ghost" onClick={() => { clearEventSetupDraft(owner); setDraftKey(createPlayerScope()); setDraftPrompt(false); }}>{t('homeDraft.discard')}</Button>
        </div>
      </div> : null}
      {tab === 'play' || (tab === 'host' && !creation && !draftPrompt) ? (
        <SlideReveal><div
          role="tablist"
          aria-label={t('home.formatMenu')}
          className="border-muted/20 mb-3 grid grid-cols-2 gap-1 rounded-2xl border bg-hull/40 p-1"
        >
          {(
            [
              { id: 'constructed', label: t('home.constructed') },
              { id: 'limited', label: t('home.limited') },
            ] as const
          ).map((item) => {
            const selected = formatTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  if (item.id !== formatTab) resetSteps();
                  setFormatTab(item.id);
                  setError(null);
                }}
                className={cx(
                  'min-h-10 rounded-xl px-3 py-2 text-center text-sm font-semibold transition',
                  selected
                    ? 'bg-neon/15 text-neon'
                    : 'text-muted hover:text-ink',
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div></SlideReveal>
      ) : null}

      {tab === 'play' && formatTab === 'constructed' ? (
        <SlideReveal elementRef={setupCard} className="home-setup-card"><Panel>
          <CommanderRulesSwitch
            value={steps.rules ? playCommander : null}
            hint={t('home.startPlayingHint')}
            onChange={setPlayCommanderToggle}
          />
          {steps.rules && <SlideReveal><ConstructedModeGrid
            value={steps.mode ? playBaseMode : null}
            name="trackerBaseMode"
            commander={playCommander}
            hint={steps.mode ? t(modeHintKey(playResolved.gameMode, playResolved.rulesFormat)) : undefined}
            onChange={pickPlayBaseMode}
          /></SlideReveal>}
          {steps.mode && <SlideReveal key={playBaseMode} scrollToBottom>
          <p className="text-muted mb-2 text-xs font-medium tracking-[0.14em] uppercase">
            {t('common.players')}
          </p>
          {trackerSeatOptions.length > 1 ? (
            <div className="mb-4 flex flex-wrap gap-1.5">
              {trackerSeatOptions.map((count) => (
                <Button
                  key={count}
                  size="sm"
                  variant={steps.seats && trackerSeats === count ? 'neon' : 'glass'}
                  onClick={() => {
                    setTrackerSeats(count);
                    setSteps(current => ({ ...current, seats: true }));
                  }}
                >
                  {count}
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-muted mb-4 text-xs">
              {t('home.alwaysPlayers', {
                count: trackerSeatOptions[0],
              })}
            </p>
          )}
          {steps.seats && <SlideReveal>
          {accountSession && playgroups.length > 0 && (playgroups.length > 1 || !playgroupOverview) && (
            <label className="mb-3 block text-xs text-muted">Quick Play group
              <select className="mt-1 h-11 w-full rounded-lg border border-muted/30 bg-void px-3 text-base text-ink"
                value={selectedPlaygroupId ?? ''} onChange={event => void onChoosePlaygroup(event.target.value || null)}>
                <option value="">No playgroup</option>
                {playgroups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
              </select>
            </label>
          )}
          {playgroupOverview && accountSession ? (
            <div className="border-muted/20 bg-void/40 mb-4 rounded-xl border p-3">
              <p className="text-muted mb-2 text-xs font-medium tracking-wider uppercase">
                Recent players · {playgroupOverview.playgroup.name}
              </p>
              <p className="mb-2 text-xs text-muted">Pick saved players to share results. Linked accounts sync automatically. Guests can claim later.</p>
              <div className="flex flex-wrap gap-1.5">
                {!playgroupOverview.guests.some(row => row.guest.linkedUserAccountId === accountSession.account.id) && (
                  <button type="button" aria-pressed={selectedLocalGuestIds.includes('me')}
                    className="rounded-xl border border-neon/40 px-2.5 py-1.5 text-xs aria-pressed:bg-neon/20"
                    onClick={() => toggleLocalGuestSelection('me')}>
                    {selectedLocalGuestIds.includes('me') ? '☑ ' : '☐ '}Me · {accountSession.account.displayName}
                  </button>
                )}
                {playgroupOverview.guests.map(({ guest, savedDecks }) => {
                  const checked = selectedLocalGuestIds.includes(guest.id);
                  const pref =
                    savedDecks.find((d) => d.preferred) ?? savedDecks[0];
                  return (
                    <button
                      key={guest.id}
                      type="button"
                      onClick={() => toggleLocalGuestSelection(guest.id)}
                      className={cx(
                        'rounded-xl border px-2.5 py-1.5 text-left text-xs transition',
                        checked
                          ? 'border-neon bg-neon/15 text-neon font-semibold'
                          : 'border-muted/20 text-muted hover:border-muted/40 hover:text-ink',
                      )}
                    >
                      <span className="block">
                        {checked ? '☑ ' : '☐ '}
                        {guest.displayName}{guest.linkedUserAccountId ? ' · Linked' : ''}
                      </span>
                      {playCommander && pref?.commanderName ? (
                        <span className="text-muted/80 block text-[10px]">
                          {pref.commanderName}
                          {pref.bracket ? ` · B${pref.bracket}` : ''}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          <Button
            type="button"
            variant="primary"
            size="lg"
            block
            className="relative z-10 mt-1"
            onClick={startTracker}
          >
            {ongoingMatch ? t('home.startNewGame') : t('home.startGame')}
          </Button>
          </SlideReveal>}
          </SlideReveal>}
        </Panel></SlideReveal>
      ) : null}

      {tab === 'play' && formatTab === 'limited' ? (
        <SlideReveal elementRef={setupCard} className="home-setup-card"><Panel>
          <fieldset className="mb-3">
            <legend className="text-muted mb-2 text-sm">
              <span className="inline-flex items-center gap-1">
                {t('home.limitedFormat')}
                <InfoTip topic={t('home.limitedFormat')}>{t(playLimited.mode === 'WINSTON_DRAFT' ? 'localLimited.winstonHint' : 'home.limitedPlayHint')}</InfoTip>
              </span>
            </legend>
            <LimitedFormatTiles
              name="playLimitedMode"
              modes={LIMITED_MODES}
              selected={steps.limited ? playLimited.mode : null}
              onSelect={(mode) => {
                updatePlayLimited({ mode });
                setSteps(current => ({ ...current, limited: true }));
                scrollToSetupCard();
              }}
            />
          </fieldset>
          {steps.limited && <SlideReveal>
          <LimitedPodSize mode={playLimited.mode} value={playLimited.playerCount}
            onChange={playerCount => updatePlayLimited({ playerCount })} />
          <LimitedTimingControls
            value={playLimited}
            playerCount={playLimited.playerCount}
            onChange={(patch) => updatePlayLimited(patch)}
          />
          <LimitedTablePlanner singlePod value={playLimited.tablePlan} players={playLimited.playerCount}
            hasDraft={playLimited.mode !== 'SEALED'} onChange={tablePlan => updatePlayLimited({ tablePlan })} />
          <Button
            type="button"
            variant="neon"
            size="lg"
            block
            onClick={startLocalLimited}
          >
            {ongoingLimited
              ? t('home.startNewLimited')
              : t('home.startLimited')}
          </Button>
          </SlideReveal>}
        </Panel></SlideReveal>
      ) : null}

      {tab === 'host' && !creation && !draftPrompt && formatTab === 'constructed' ? (
        <SlideReveal elementRef={setupCard} className="home-setup-card"><Panel onSubmit={onCreate}>
          <fieldset className="mb-4">
            <legend className="text-muted mb-2 text-sm">{t('common.game')}</legend>
            <CommanderRulesSwitch
              value={steps.rules ? hostCommander : null}
              onChange={setHostCommanderToggle}
            />
            {steps.rules && <SlideReveal><ConstructedModeGrid
              value={steps.mode ? hostBaseMode : null}
              name="hostBaseMode"
              commander={hostCommander}
              hint={steps.mode ? t(modeHostHintKey(hostResolved.gameMode, hostResolved.rulesFormat)) : undefined}
              onChange={pickHostBaseMode}
            /></SlideReveal>}
          </fieldset>
          {steps.mode && <SlideReveal scrollToBottom>
          {!tournamentEligible ? (
            <p className="text-muted mb-4 text-xs">
              {t('tournament.teamModeUnavailable')}
            </p>
          ) : null}
          <fieldset className="mb-4">
            <legend className="text-muted mb-2 text-sm">
              {t('home.playStyle')}
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <label
                className={cx(
                  'cursor-pointer rounded-xl border p-3 transition',
                  steps.style && operationMode === 'ROLLING'
                    ? 'border-neon bg-neon/10'
                    : 'border-muted/20 hover:border-muted/40',
                )}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="operationMode"
                  checked={steps.style && operationMode === 'ROLLING'}
                  onChange={() => {
                    setOperationMode('ROLLING');
                    setSteps(current => ({ ...current, style: true }));
                  }}
                />
                <span className="block text-sm font-semibold">
                  {t('home.rollingPlay')}
                </span>
                <span className="text-muted mt-1 block text-xs">
                  {t('home.rollingPlayHint')}
                </span>
              </label>
              <label
                className={cx(
                  'cursor-pointer rounded-xl border p-3 transition',
                  steps.style && operationMode === 'ROUNDS'
                    ? 'border-neon bg-neon/10'
                    : 'border-muted/20 hover:border-muted/40',
                )}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="operationMode"
                  checked={steps.style && operationMode === 'ROUNDS'}
                  onChange={() => {
                    setOperationMode('ROUNDS');
                    setSteps(current => ({ ...current, style: true }));
                    setTournamentFormat(null);
                  }}
                />
                <span className="block text-sm font-semibold">
                  {t('home.synchronizedRounds')}
                </span>
                <span className="text-muted mt-1 block text-xs">
                  {t('home.synchronizedRoundsHint')}
                </span>
              </label>
            </div>
          </fieldset>
          {steps.style && <SlideReveal>
          <Field
            label={t('home.eventName')}
            value={name}
            onChange={(change) => setName(change.target.value)}
            placeholder={suggestedName}
            autoComplete="off"
          />
          {hostPlaygroupPicker}
          {invitationFields}
          <TablePlanner title={t('tablePlan.playing')}
            value={tableLayouts ?? Array.from({ length: Number(tableCount) || 1 }, () => ({ shape: 'square' as const, seats: eventPodSize }))}
            allowedSizes={tournamentFormat ? [tournamentMatchSize] : eventTablePolicy({ gameMode, preferredPodSize: eventPodSize, allowThreePods, allowFivePods }).allowedSizes}
            preferredSize={tournamentFormat ? tournamentMatchSize : eventPodSize}
            onChange={tables => { setTableLayouts(tables); setTableCount(String(tables.length)); }} />
          {tournamentEligible && operationMode === 'ROLLING' ? (
            <fieldset className="mb-4">
              <legend className="text-muted mb-2 text-sm">
                {t('tournament.eventStructure')}
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                <label
                  className={cx(
                    'cursor-pointer rounded-xl border p-3 transition',
                    tournamentFormat === null
                      ? 'border-neon bg-neon/10'
                      : 'border-muted/20 hover:border-muted/40',
                  )}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name="tournamentFormat"
                    checked={tournamentFormat === null}
                    onChange={() => setTournamentFormat(null)}
                  />
                  <span className="block text-sm font-semibold">
                    {t('tournament.casual')}
                  </span>
                  <span className="text-muted mt-1 block text-xs">
                    {t('tournament.casualHint')}
                  </span>
                </label>
                <label
                  className={cx(
                    'cursor-pointer rounded-xl border p-3 transition',
                    tournamentFormat === 'single-elimination'
                      ? 'border-neon bg-neon/10'
                      : 'border-muted/20 hover:border-muted/40',
                  )}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name="tournamentFormat"
                    checked={tournamentFormat === 'single-elimination'}
                    onChange={() =>
                      setTournamentFormat('single-elimination')
                    }
                  />
                  <span className="block text-sm font-semibold">
                    {t('tournament.singleElimination')}
                  </span>
                  <span className="text-muted mt-1 block text-xs">
                    {t('tournament.singleEliminationHint', {
                      size: tournamentMatchSize,
                    })}
                  </span>
                </label>
                <label
                  className={cx(
                    'cursor-pointer rounded-xl border p-3 transition',
                    tournamentFormat === 'swiss'
                      ? 'border-neon bg-neon/10'
                      : 'border-muted/20 hover:border-muted/40',
                  )}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name="tournamentFormat"
                    checked={tournamentFormat === 'swiss'}
                    onChange={() => setTournamentFormat('swiss')}
                  />
                  <span className="block text-sm font-semibold">
                    {t('tournament.swiss')}
                  </span>
                  <span className="text-muted mt-1 block text-xs">
                    {t('tournament.swissHint')}
                  </span>
                </label>
              </div>
              {tournamentFormat ? (
                <div className="mt-3 space-y-3 rounded-xl border border-ink/10 bg-ink/[0.025] p-3">
                  <fieldset>
                    <legend className="text-muted mb-2 text-xs tracking-wide uppercase">
                      {t('tournament.matchSize')}
                    </legend>
                    <div className="grid grid-cols-4 gap-2">
                      {[2, 3, 4, 5].map((size) => (
                        <label
                          key={size}
                          className={cx(
                            'cursor-pointer rounded-lg border p-2 text-center text-sm font-semibold transition',
                            tournamentMatchSize === size
                              ? 'border-neon bg-neon/10 text-neon'
                              : 'border-muted/20 text-muted hover:border-muted/40',
                          )}
                        >
                          <input
                            type="radio"
                            name="tournamentMatchSize"
                            value={size}
                            checked={tournamentMatchSize === size}
                            onChange={() => setTournamentMatchSize(size)}
                            className="sr-only"
                          />
                          {size}
                        </label>
                      ))}
                    </div>
                    <p className="text-muted mt-2 text-xs">
                      {tournamentMatchSize === 2
                        ? t('tournament.matchSizeDuelHint')
                        : t('tournament.matchSizePodHint', {
                            size: tournamentMatchSize,
                          })}
                    </p>
                  </fieldset>
                  <fieldset>
                    <legend className="text-muted mb-2 text-xs tracking-wide uppercase">
                      {tournamentFormat === 'single-elimination'
                        ? t('tournament.openingBestOf')
                        : t('tournament.roundBestOf')}
                    </legend>
                    <div className="grid grid-cols-3 gap-2">
                      {([1, 3, 5] as SeriesLength[]).map((bestOf) => (
                        <label
                          key={bestOf}
                          className={cx(
                            'cursor-pointer rounded-lg border p-2 text-center text-sm font-semibold transition',
                            defaultBestOf === bestOf
                              ? 'border-neon bg-neon/10 text-neon'
                              : 'border-muted/20 text-muted hover:border-muted/40',
                          )}
                        >
                          <input
                            type="radio"
                            name="defaultBestOf"
                            value={bestOf}
                            checked={defaultBestOf === bestOf}
                            onChange={() => setDefaultBestOf(bestOf)}
                            className="sr-only"
                          />
                          {t('tournament.bestOf', { count: bestOf })}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {tournamentFormat === 'single-elimination' ? (
                    <fieldset>
                      <legend className="text-muted mb-2 text-xs tracking-wide uppercase">
                        {t('tournament.finalBestOf')}
                      </legend>
                      <div className="grid grid-cols-3 gap-2">
                        {([1, 3, 5] as SeriesLength[]).map((bestOf) => (
                          <label
                            key={bestOf}
                            className={cx(
                              'cursor-pointer rounded-lg border p-2 text-center text-sm font-semibold transition',
                              finalBestOf === bestOf
                                ? 'border-neon bg-neon/10 text-neon'
                                : 'border-muted/20 text-muted hover:border-muted/40',
                            )}
                          >
                            <input
                              type="radio"
                              name="finalBestOf"
                              value={bestOf}
                              checked={finalBestOf === bestOf}
                              onChange={() => setFinalBestOf(bestOf)}
                              className="sr-only"
                            />
                            {t('tournament.bestOf', { count: bestOf })}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ) : (
                    <Field
                      label={t('tournament.swissRounds')}
                      hint={t('tournament.swissRoundsHint')}
                      value={swissRounds}
                      onChange={(change) => setSwissRounds(change.target.value)}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={16}
                      required
                    />
                  )}
                </div>
              ) : null}
            </fieldset>
          ) : null}
          {gameMode === 'commander' ? (
            <fieldset className="mb-4">
              <legend className="text-muted mb-2 text-sm">
                {t('home.targetTableSize')}
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {[3, 4, 5].map((size) => (
                  <label
                    key={size}
                    className={cx(
                      'cursor-pointer rounded-xl border p-2 text-center text-sm font-semibold transition',
                      commanderPodSize === size
                        ? 'border-neon bg-neon/10 text-neon'
                        : 'border-muted/20 text-muted hover:border-muted/40',
                    )}
                  >
                    <input
                      type="radio"
                      name="commanderPodSize"
                      value={size}
                      checked={commanderPodSize === size}
                      onChange={() => setCommanderPodSize(size)}
                      className="sr-only"
                    />
                    {size}
                  </label>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={allowThreePods} onChange={(change) => setAllowThreePods(change.target.checked)} />
                  {t('host.allowThreePods')}
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={allowFivePods} onChange={(change) => setAllowFivePods(change.target.checked)} />
                  {t('host.allowFivePods')}
                </label>
              </div>
            </fieldset>
          ) : gameMode === 'multiplayer' ? (
            <fieldset className="mb-4">
              <legend className="text-muted mb-2 text-sm">
                {t('home.targetTableSize')}
              </legend>
              <div className="grid grid-cols-4 gap-2">
                {[3, 4, 5, 6].map((size) => (
                  <label
                    key={size}
                    className={cx(
                      'cursor-pointer rounded-xl border p-2 text-center text-sm font-semibold transition',
                      multiplayerPodSize === size
                        ? 'border-neon bg-neon/10 text-neon'
                        : 'border-muted/20 text-muted hover:border-muted/40',
                    )}
                  >
                    <input
                      type="radio"
                      name="multiplayerPodSize"
                      value={size}
                      checked={multiplayerPodSize === size}
                      onChange={() => setMultiplayerPodSize(size)}
                      className="sr-only"
                    />
                    {size}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : gameMode === 'treachery' ? (
            <fieldset className="mb-4">
              <legend className="text-muted mb-2 text-sm">
                {t('home.targetTableSize')}
              </legend>
              <div className="grid grid-cols-5 gap-2">
                {TREACHERY_POD_SIZES.map((size) => (
                  <label
                    key={size}
                    className={cx(
                      'cursor-pointer rounded-xl border p-2 text-center text-sm font-semibold transition',
                      preferredPodSize === size
                        ? 'border-neon bg-neon/10 text-neon'
                        : 'border-muted/20 text-muted hover:border-muted/40',
                    )}
                  >
                    <input
                      type="radio"
                      name="preferredPodSize"
                      value={size}
                      checked={preferredPodSize === size}
                      onChange={() => setPreferredPodSize(size)}
                      className="sr-only"
                    />
                    {size}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : gameMode === 'assassin' ? (
            <fieldset className="mb-4">
              <legend className="text-muted mb-2 text-sm">
                {t('home.targetTableSize')}
              </legend>
              <div className="grid grid-cols-6 gap-2">
                {ASSASSIN_POD_SIZES.map((size) => (
                  <label
                    key={size}
                    className={cx(
                      'cursor-pointer rounded-xl border p-2 text-center text-sm font-semibold transition',
                      assassinPodSize === size
                        ? 'border-neon bg-neon/10 text-neon'
                        : 'border-muted/20 text-muted hover:border-muted/40',
                    )}
                  >
                    <input
                      type="radio"
                      name="assassinPodSize"
                      value={size}
                      checked={assassinPodSize === size}
                      onChange={() => setAssassinPodSize(size)}
                      className="sr-only"
                    />
                    {size}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : gameMode === 'duel' ||
            gameMode === 'duel-commander' ||
            gameMode === 'brawl' ? (
            <p className="text-muted mb-4 text-sm">
              {gameMode === 'duel'
                ? t('home.duelFixedSeats')
                : gameMode === 'duel-commander'
                  ? t('home.duelCommanderFixedSeats')
                  : t('home.brawlFixedSeats')}
            </p>
          ) : gameMode === 'emperor' ? (
            <p className="text-muted mb-4 text-sm">
              {t('home.emperorFixedSeats')}
            </p>
          ) : gameMode === 'star' ? (
            <p className="text-muted mb-4 text-sm">{t('home.starFixedSeats')}</p>
          ) : gameMode === 'archenemy-commander' ? (
            <p className="text-muted mb-4 text-sm">
              {t('home.archenemyFixedSeats')}
            </p>
          ) : gameMode === 'two-headed-giant' ? (
            <p className="text-muted mb-4 text-sm">
              {t('home.twoHeadedFixedSeats')}
            </p>
          ) : null}
          <Field
            label={t('home.eventLasts')}
            hint={t('home.eventLastsHint')}
            value={lifetimeHours}
            onChange={(change) => setLifetimeHours(change.target.value)}
            type="number"
            inputMode="numeric"
            min={1}
            max={168}
            required
          />
          {draftNotice}
          {!planInvitation && <Field
            label={t('home.hostPin')}
            hint={t('home.hostPinHint')}
            value={hostPin}
            onChange={(change) => setHostPin(change.target.value)}
            inputMode="numeric"
            autoComplete="off"
            required
          />}
          {createButton}
          </SlideReveal>}
          </SlideReveal>}
        </Panel></SlideReveal>
      ) : null}

      {tab === 'host' && !creation && !draftPrompt && formatTab === 'limited' ? (
        <SlideReveal elementRef={setupCard} className="home-setup-card"><Panel onSubmit={onCreate}>
          <fieldset className="mb-4">
            <legend className="text-muted mb-2 text-sm">
              <span className="inline-flex items-center gap-1">
                {t('home.limitedFormat')}
                <InfoTip topic={t('home.limitedFormat')}>{t(hostLimited?.mode === 'WINSTON_DRAFT' ? 'localLimited.winstonHint' : 'home.limitedHostHint')}</InfoTip>
              </span>
            </legend>
            <LimitedFormatTiles
              name="hostLimitedMode"
              modes={LIMITED_MODES}
              selected={steps.limited ? hostLimited?.mode ?? 'BOOSTER_DRAFT' : null}
              onSelect={(mode) => {
                setSteps(current => ({ ...current, limited: true }));
                scrollToSetupCard();
                setLimitedConfigs((current) =>
                  selectExclusiveHostLimitedMode(current, mode),
                );
              }}
            />
          </fieldset>
          {steps.limited && <SlideReveal>
          <Field
            label={t('home.eventName')}
            value={name}
            onChange={(change) => setName(change.target.value)}
            placeholder={suggestedName}
            autoComplete="off"
          />
          {hostPlaygroupPicker}
          {invitationFields}

          {hostLimited ? (
            <>
            <LimitedPodSize mode={hostLimited.mode} value={hostLimited.preferredCohortSize ?? hostLimited.minCohortSize}
              onChange={count => setLimitedConfigs(current => patchHostLimitedConfig(current, hostLimited.mode, {
                preferredCohortSize: count,
                minCohortSize: count,
                maxCohortSize: count,
                tablePlan: defaultLimitedTablePlan(count, true),
              }))} />
            <LimitedTimingControls
              value={hostLimited}
              playerCount={hostLimited.preferredCohortSize ?? hostLimited.minCohortSize}
              onChange={(patch) =>
                setLimitedConfigs((current) =>
                  patchHostLimitedConfig(current, hostLimited.mode, patch),
                )
              }
            />
            <LimitedTablePlanner value={hostLimited.tablePlan}
              players={hostLimited.preferredCohortSize ?? hostLimited.minCohortSize}
              hasDraft={hostLimited.mode !== 'SEALED'}
              onChange={tablePlan => setLimitedConfigs(current => patchHostLimitedConfig(current, hostLimited.mode, { tablePlan }))} />
            </>
          ) : null}
          <Field
            label={t('home.eventLasts')}
            hint={t('home.eventLastsHint')}
            value={lifetimeHours}
            onChange={(change) => setLifetimeHours(change.target.value)}
            type="number"
            inputMode="numeric"
            min={1}
            max={168}
            required
          />
          {draftNotice}
          {!planInvitation && <Field
            label={t('home.hostPin')}
            hint={t('home.hostPinHint')}
            value={hostPin}
            onChange={(change) => setHostPin(change.target.value)}
            inputMode="numeric"
            autoComplete="off"
            required
          />}
          {createButton}
          </SlideReveal>}
        </Panel></SlideReveal>
      ) : null}

      {tab === 'scan' ? (
        <SlideReveal><Panel
          title={
            <span className="inline-flex items-center gap-2">
              <QrCode size={18} aria-hidden />
              {t('home.scanQr')}
            </span>
          }
          aside={t('home.playerAside')}
        >
          <p className="text-muted mb-4 text-sm">{t('home.scanQrHint')}</p>
          <Button
            type="button"
            variant="neon"
            size="lg"
            block
            className="mb-4"
            onClick={() => {
              setError(null);
              setScannerOpen(true);
            }}
          >
            <QrCode size={18} aria-hidden />
            {t('home.openScanner')}
          </Button>
          <form onSubmit={onLookup}>
            <Field
              label={t('home.joinCode')}
              hint={t('home.joinCodeHint')}
              value={joinCode}
              onChange={(change) => setJoinCode(change.target.value)}
              placeholder={t('home.joinCodePlaceholder')}
              autoComplete="off"
              className="font-mono tracking-[0.3em] uppercase"
              required
              wrapperClassName="mb-3"
            />
            <Button type="submit" variant="glass" size="lg" block>
              {t('home.join')}
            </Button>
          </form>
        </Panel></SlideReveal>
      ) : null}

      {staleJoin ? (
        <p className="text-muted text-sm">{t('home.staleJoin')}</p>
      ) : null}
      {error ? <p className="text-danger text-sm">{error}</p> : null}


      {scannerOpen ? (
        <QrScannerDialog
          onClose={() => setScannerOpen(false)}
          onDetect={(code) => {
            setScannerOpen(false);
            void navigate(`/e/${code}`);
          }}
        />
      ) : null}
    </>
  );
}

function modeHintKey(mode: GameMode, rulesFormat: RulesFormat): string {
  if (rulesFormat === 'normal' && mode !== 'duel' && mode !== 'multiplayer') {
    return `modes.${mode}.normal.hint`;
  }
  return `modes.${mode}.hint`;
}

function modeHostHintKey(mode: GameMode, rulesFormat: RulesFormat): string {
  if (mode === 'commander') {
    return 'home.targetTableSize';
  }
  if (rulesFormat === 'normal' && mode !== 'duel' && mode !== 'multiplayer') {
    return `modes.${mode}.normal.hostHint`;
  }
  return `modes.${mode}.hostHint`;
}

function CommanderRulesSwitch({
  value,
  onChange,
  hint,
}: {
  hint?: string;
  value: boolean | null;
  onChange: (commander: boolean) => void;
}) {
  const { t } = useTranslation();

  return (
    <fieldset className="border-muted/20 mb-4 min-w-0 border-b pb-4">
      <legend className="text-muted mb-2 text-xs font-medium tracking-[0.14em] uppercase">
        <span className="inline-flex items-center gap-1">
          {t('home.rulesFormat')}
          {hint && <InfoTip topic={t('home.rulesFormat')}>{hint}</InfoTip>}
        </span>
      </legend>
      <div className="border-muted/25 bg-ink/5 grid grid-cols-2 gap-1 rounded-full border p-1">
        {[false, true].map((commander) => (
          <button
            key={String(commander)}
            type="button"
            aria-pressed={value === commander}
            onClick={() => onChange(commander)}
            className={cx(
              'flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full border border-transparent px-2 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon',
              value === commander
                ? 'border-neon/60 bg-neon/15 text-neon shadow-[0_0_18px_-6px_var(--color-neon)]'
                : 'text-muted hover:text-ink',
            )}
          >
            <Check size={14} aria-hidden className={value === commander ? 'shrink-0' : 'invisible shrink-0'} />
            {t(commander ? 'home.commanderRules' : 'home.classicRules')}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ConstructedModeGrid({
  hint,
  value,
  name,
  commander,
  onChange,
}: {
  hint?: string;
  value: ConstructedBaseMode | null;
  name: string;
  commander: boolean;
  onChange: (mode: ConstructedBaseMode) => void;
}) {
  const { t } = useTranslation();

  return (
    <fieldset className="mb-2 min-w-0">
      <legend className="text-muted mb-2 text-xs font-medium tracking-[0.14em] uppercase">
        <span className="inline-flex items-center gap-1">
          {t('home.gameMode')}
          {hint && <InfoTip topic={t('home.gameMode')}>{hint}</InfoTip>}
        </span>
      </legend>
      <div className="grid grid-cols-2 gap-2">
        {CONSTRUCTED_BASE_MODES.map((mode) => {
          const disabled = baseModeRequiresCommander(mode) && !commander;
          return (
            <label
              key={mode}
              data-glass-button
              aria-disabled={disabled || undefined}
              title={
                disabled ? t('home.brawlRequiresCommander') : undefined
              }
              className={cx(
                'min-h-11 rounded-xl border p-2.5 text-center text-sm font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neon has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-void',
                disabled
                  ? 'border-muted/15 text-muted/40 cursor-not-allowed'
                  : 'cursor-pointer',
                !disabled && value === mode
                  ? 'border-neon bg-neon/10 text-neon'
                  : !disabled
                    ? 'border-muted/20 text-muted hover:border-muted/40'
                    : null,
              )}
            >
              <input
                type="radio"
                name={name}
                value={mode}
                checked={value === mode}
                disabled={disabled}
                onChange={() => onChange(mode)}
                className="sr-only"
              />
              {t(`modes.${mode}.label`)}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function SlideReveal({ children, className, elementRef, scrollToBottom = false }: {
  children: ReactNode;
  className?: string;
  elementRef?: Ref<HTMLDivElement>;
  scrollToBottom?: boolean;
}) {
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!scrollToBottom) return;
    let cancelled = false;
    const frame = window.requestAnimationFrame(() => {
      const animations = content.current?.getAnimations?.() ?? [];
      void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
        if (cancelled) return;
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
      });
    });
    return () => { cancelled = true; window.cancelAnimationFrame(frame); };
  }, [scrollToBottom]);
  return <div ref={elementRef} className={cx('home-slide', className)}><div ref={content} className="home-slide__content">{children}</div></div>;
}
