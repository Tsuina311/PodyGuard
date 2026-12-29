import { validPreviousResults, mythicKey, type MythicTotals } from '@podyguard/shared';
import { importMythicGames } from './mythic-history.js';
import {
  buildTableAreas,
  limitedTableGroups,
  validateTableLayouts,
  validateLimitedTablePlan,
  parsePregameAgreement,
  challengeInPack,
  cloneOfficialPack,
  emptyPrivatePack,
  OFFICIAL_COMMANDER_CHALLENGES,
  parseChallengePack,
  assignTreacheryRoles,
  assignTreacheryIdentities,
  parseGameMode,
  parseRulesFormat,
  resolveRulesFormat,
  cancelTournamentMatch,
  createTournamentState,
  currentTournamentRound,
  markTournamentMatchFormed,
  markTournamentMatchPlaying,
  normalizeTournamentState,
  recordTournamentGame,
  setTournamentMatchBestOf,
  startTournament,
  treacheryIdentityById,
  treacheryDistribution,
  EventStatus,
  ParticipantStatus,
  PhysicalTableStatus,
  addLimitedTimerSeconds,
  calculateLimitedStandings,
  deterministicDraftSeats,
  everyoneSeated,
  applyLimitedSeatChoice,
  limitedTablesNeeded,
  confirmLimitedSeat,
  recordLimitedPhaseAck,
  isLimitedMode,
  limitedModeConfig,
  pairLimitedRound,
  plannedLimitedRounds,
  pauseLimitedTimer,
  resumeLimitedTimer,
  startLimitedTimer,
  validateLimitedCohortSize,
  type ChallengePack,
  type EventMetrics,
  type EventOperationMode,
  type GameMode,
  type EventSnapshot,
  type LimitedEventModeConfig,
  type LimitedSeatState,
  type LimitedGameWinner,
  type LimitedMatchOutcome,
  type LimitedMode,
  type LimitedSessionStatus,
  type LimitedTimerPhase,
  type PodRating,
  type ProductEventName,
  type PublicEvent,
  type PublicLimitedSession,
  type PublicParticipant,
  type PublicPod,
  type PublicTable,
  type PublicChallengeCompletion,
  type RulesFormat,
  type TreacheryRoleAssignment,
  type SeriesLength,
  type TablePreferenceKind,
  type TournamentFormat,
  type TournamentOptions,
  type TournamentState,
  type DuelMatchOutcome,
  type CommanderSelection,
  type DerivedStats,
  type GameRecord,
  type GameResultType,
  type GuestIdentityVerification,
  type GuestProfile,
  type JoinGuestSuggestion,
  type JoinGuestSuggestionsResponse,
  type JoinSavedDeckSuggestion,
  type Playgroup,
  type PlaygroupOverview,
  type SavedDeckProfile,
  type UserAccount,
  isSavedDeckCompatibleWithEvent,
  normalizeJoinCode,
  typicalGameDurationSeconds,
  currentEventRound,
} from '@podyguard/shared';
import { acceptClaim, inviteGuest, prepareClaim, type ClaimRequest } from './guest-claims.js';
import { createHash, randomUUID } from 'node:crypto';
import { EventManagementForbiddenError } from '../authorization/index.js';
import {
  InvalidAccountSessionError,
  InvalidParticipantSessionError,
  type IdentityBoundary,
} from '../identity/index.js';
import { boundedFlex, createMatches, eventMatchOptions } from '@podyguard/matching';
import { generateJoinCode } from './join-code.js';
import { nextBotName } from './bot-names.js';
import { SEATS_PER_TABLE } from './plan-pods.js';
import {
  DevToolsDisabledError,
  DuplicateGuestNameError,
  EventNotFoundError,
  EventNotJoinableError,
  GuestProfileNotFoundError,
  InvalidHostPinError,
  InvalidParticipantTransitionError,
  JoinCodeConflictError,
  EventCreationConflictError,
  LimitedPersistenceConflictError,
  ParticipantNotFoundError,
  PlaygroupForbiddenError,
  PlaygroupNotFoundError,
  SavedDeckNotFoundError,
  TableNotFoundError,
  PodNotFoundError,
  type EventStore,
  type StoredAssignment,
  type StoredCompletedGame,
  type StoredDeck,
  type StoredEvent,
  type StoredLimitedMatch,
  type StoredLimitedParticipant,
  type StoredLimitedSession,
  type StoredParticipant,
  type StoredTable,
} from './event-store.js';
import {
  assertPlaygroupName,
  AuthChallengeInvalidError,
  AuthChallengeRateLimitedError,
  personalHistoryRecords,
  buildAccountDashboard,
  buildPlaygroupOverview,
  getJoinGuestDecksForEvent,
  getJoinSuggestionsForEvent,
  loginWithNeonAuthFlow,
  normalizeSavedDeckInput,
  recordLimitedMatchToHistory,
  recordPodCompletionToHistory,
  recordRoundAssignmentToHistory,
  requireAuthenticatedAccount,
  requireOwnedPlaygroup,
  startEmailAuthFlow,
  syncGuestDecksOnJoinOrUpdate,
  toPublicGameRecord,
  toPublicGuestProfile,
  toPublicPlaygroup,
  toPublicSavedDeckProfile,
  toPublicUserAccount,
  tryResolveAuthenticatedAccount,
  verifyEmailAuthFlow,
} from './playgroup-domain.js';
import { GoogleSignInError, type VerifiedGoogleAccount } from '../identity/google-sign-in.js';
import {
  assertDecks,
  assertDisplayName,
  assertEventName,
  assertLifetimeHours,
  assertPreferredPodSize,
  assertHostPin,
  assertTableCount,
  assertTableLabel,
  hashHostPin,
  InvalidEventInputError,
  verifyHostPin,
  type DeckDraft,
} from './validation.js';
import { computeEventMetrics } from './metrics.js';
import {
  assertRollingMatchAllowed,
  completeCurrentRound,
  correctPriorAssignmentResult,
  dropRoundParticipantMeta,
  generateNextRound,
  initializeRoundStateForEvent,
  lateRegisterRoundParticipantMeta,
  markMissingRoundParticipantMeta,
  parseOperationModeInput,
  parseRoundCountInput,
  previewRepairRound,
  publishCurrentRound,
  repairCurrentRound,
  reportAssignmentResult,
  requireRoundState,
  resolveStalePairingBasis,
  setRoundParticipantTableLock,
  startCurrentRound,
  swapCurrentRoundPlayers,
  syncRoundParticipants,
} from './round-orchestration.js';
import {
  roundAssignmentOwnerId,
} from './table-authority.js';

const JOIN_CODE_ATTEMPTS = 8;

export class LimitedSessionNotFoundError extends Error {
  readonly code = 'LIMITED_SESSION_NOT_FOUND';

  constructor() {
    super('Limited session not found.');
    this.name = 'LimitedSessionNotFoundError';
  }
}

export type LimitedResultInput = {
  outcome: LimitedMatchOutcome;
  playerAGameWins: number;
  playerBGameWins: number;
};

export type CreateEventInput = {
  gameNightId?: string | null;
  pregameAgreement?: import('@podyguard/shared').PregameAgreement;
  name: string;
  hostPin: string;
  tableCount: number;
  tableLayouts?: import('@podyguard/shared').TableLayout[];
  gameMode?: GameMode;
  rulesFormat?: RulesFormat;
  allowThreePods?: boolean;
  allowFivePods?: boolean;
  preferredPodSize?: number;
  lifetimeHours?: number;
  tournamentFormat?: TournamentFormat;
  tournamentOptions?: TournamentOptions;
  limitedModeConfigs?: LimitedEventModeConfig[];
  operationMode?: EventOperationMode;
  roundCount?: number | 'AUTO';
  playgroupId?: string | null;
  showReturningPlayerSuggestions?: boolean;
  guestIdentityVerification?: GuestIdentityVerification;
  creationKey?: string;
};

export type JoinEventOptions = {
  guestProfileId?: string;
  savedDeckProfileId?: string;
  rememberMe?: boolean;
  accountToken?: string;
};

export type CreateEventResult = {
  event: PublicEvent;
  hostToken: string;
};

export type JoinEventResult = {
  event: PublicEvent;
  participant: PublicParticipant;
  token: string;
};

export type HostUnlockResult = {
  event: PublicEvent;
  hostToken: string;
};

export type AddTablesInput = {
  count?: number;
  labels?: string[];
};

export type EventServiceOptions = {
  isDev?: boolean;
  now?: () => Date;
};

export type MatchResult = {
  pods: PublicPod[];
  botsAdded: number;
};

export class EventService {
  constructor(
    private readonly store: EventStore,
    private readonly identity: IdentityBoundary,
    private readonly options: EventServiceOptions = {},
  ) {}

  async findGameNightEvent(
    playgroupId: string,
    gameNightId: string,
    accountToken: string,
  ) {
    await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    const event = (await this.store.listEventsByPlaygroup(playgroupId)).find(
      (e) => e.gameNightId === gameNightId,
    );
    return event ? this.presentEvent(event) : undefined;
  }

  async createEvent(
    input: CreateEventInput,
    accountToken?: string,
  ): Promise<CreateEventResult> {
    let pregameAgreement;
    try {
      pregameAgreement = parsePregameAgreement(input.pregameAgreement);
    } catch (error) {
      throw new InvalidEventInputError((error as Error).message);
    }
    const name = assertEventName(input.name);
    const hostPin = assertHostPin(input.hostPin);
    let ownerUserId: string | null = null;
    let playgroupId: string | null = null;
    let guestIdentityVerification: GuestIdentityVerification =
      input.guestIdentityVerification === 'HOST_CONFIRM'
        ? 'HOST_CONFIRM'
        : 'NONE';

    if (input.playgroupId) {
      const { account, playgroup } = await requireOwnedPlaygroup(
        this.store,
        this.identity,
        accountToken ?? '',
        input.playgroupId,
      );
      ownerUserId = account.id;
      playgroupId = playgroup.id;
      if (!input.guestIdentityVerification) {
        guestIdentityVerification = playgroup.guestIdentityVerification;
      }
    } else if (accountToken) {
      const account = await tryResolveAuthenticatedAccount(
        this.store,
        this.identity,
        accountToken,
      );
      if (account) {
        ownerUserId = account.id;
      }
    }
    const showReturningPlayerSuggestions =
      input.showReturningPlayerSuggestions !== false;
    const gameMode: GameMode = parseGameMode(input.gameMode);
    const rulesFormat = resolveRulesFormat(
      gameMode,
      parseRulesFormat(input.rulesFormat),
    );
    const preferredPodSize = assertPreferredPodSize(
      gameMode,
      input.preferredPodSize,
    );
    const tournamentFormat = parseTournamentFormat(input.tournamentFormat);
    if (
      tournamentFormat &&
      (gameMode === 'two-headed-giant' ||
        gameMode === 'archenemy-commander' ||
        gameMode === 'emperor')
    ) {
      throw new InvalidEventInputError(
        'Tournaments currently require individual winners.',
      );
    }
    const tournamentOptions = parseTournamentOptions(input.tournamentOptions);
    const limitedModeConfigs = normalizeLimitedModeConfigs(
      input.limitedModeConfigs,
    );
    const operationMode = parseOperationModeInput(input.operationMode) ?? 'ROLLING';
    const roundCount = parseRoundCountInput(input.roundCount);
    const lifetimeHours = assertLifetimeHours(input.lifetimeHours);
    const createdAt = this.now();
    const expiresAt = new Date(
      createdAt.getTime() + lifetimeHours * 60 * 60 * 1000,
    );
    const allowFivePods = gameMode === 'commander'
      ? input.allowFivePods ?? true
      : resolveAllowFivePods(gameMode, preferredPodSize, false);
    const allowThreePods = gameMode === 'commander'
      ? input.allowThreePods ?? true
      : resolveAllowThreePods(gameMode, preferredPodSize, false);
    const labels = resolveTableLabels({ count: input.tableCount }, 0);
    const limitedPlan = limitedModeConfigs.find(config => config.enabled && config.tablePlan)?.tablePlan;
    if (limitedPlan && limitedModeConfigs.some(config => config.enabled && config.tablePlan && JSON.stringify(config.tablePlan) !== JSON.stringify(limitedPlan))) {
      throw new InvalidEventInputError('Enabled Limited modes must share the same physical table plan.');
    }
    let areas: ReturnType<typeof buildTableAreas> | undefined;
    try {
      const play = limitedPlan?.play ?? (input.tableLayouts ? validateTableLayouts(input.tableLayouts) : undefined);
      if (play) {
        const policy = limitedPlan ? { allowedSizes: [2], preferredSize: 2 }
          : tournamentFormat ? { allowedSizes: [tournamentOptions.matchSize ?? 2], preferredSize: tournamentOptions.matchSize ?? 2 }
          : eventMatchOptions({ gameMode, preferredPodSize, allowThreePods, allowFivePods });
        areas = buildTableAreas(play, policy.allowedSizes!, policy.preferredSize!, limitedPlan?.draft);
      }
    } catch (error) {
      throw new InvalidEventInputError(error instanceof Error ? error.message : 'Invalid table layout.');
    }
    const hostCredentialHash = await hashHostPin(hostPin);
    let initialTournamentState: TournamentState | undefined;
    if (tournamentFormat) {
      try {
        initialTournamentState = createTournamentState(
          tournamentFormat,
          tournamentOptions.matchSize ?? 2,
          tournamentOptions,
        );
      } catch (error) {
        throw new InvalidEventInputError(
          error instanceof Error ? error.message : 'Invalid tournament options.',
        );
      }
    }
    const initialRoundState =
      operationMode === 'ROUNDS'
        ? initializeRoundStateForEvent({
            gameMode,
            preferredPodSize,
            allowThreePods,
            allowFivePods,
            roundCount,
          })
        : null;

    const create = async (): Promise<StoredEvent> => {
      let stored: StoredEvent | undefined;
      for (let attempt = 0; attempt < JOIN_CODE_ATTEMPTS; attempt += 1) {
        try {
          stored = await this.store.insertEvent({
            name,
            joinCode: generateJoinCode(),
            hostCredentialHash,
            pregameAgreement,
            gameNightId: input.gameNightId,
            gameMode,
            rulesFormat,
            allowThreePods,
            allowFivePods,
            preferredPodSize,
            tournamentFormat,
            tournamentState: initialTournamentState,
            limitedModeConfigs,
            operationMode,
            roundState: initialRoundState,
            ownerUserId,
            playgroupId,
            showReturningPlayerSuggestions,
            guestIdentityVerification,
            expiresAt,
            createdAt,
          });
          break;
        } catch (error) {
          if (error instanceof JoinCodeConflictError && attempt < JOIN_CODE_ATTEMPTS - 1) continue;
          throw error;
        }
      }
      if (!stored) throw new JoinCodeConflictError();

      for (const [index, entry] of (areas ?? labels.map(label => ({ label, area: undefined }))).entries()) {
        await this.store.insertTable({ eventId: stored.id, label: entry.label, area: entry.area, sortOrder: index });
      }
      return stored;
    };

    let stored: StoredEvent;
    if (input.creationKey) {
      const keyHash = createHash('sha256').update(input.creationKey).digest('hex');
      const fingerprint = createHash('sha256').update(JSON.stringify({
        name, tableCount: input.tableCount, tableLayouts: input.tableLayouts ?? null, lifetimeHours,
        gameMode, rulesFormat, allowThreePods, allowFivePods, preferredPodSize, tournamentFormat,
        tournamentOptions, limitedModeConfigs, operationMode, roundCount, playgroupId, ownerUserId,
        showReturningPlayerSuggestions, guestIdentityVerification,
      })).digest('hex');
      stored = await this.store.creationTransaction(async () => {
        const claim = await this.store.claimEventCreation(keyHash, fingerprint);
        if (claim.fingerprint !== fingerprint) throw new EventCreationConflictError();
        if (claim.eventId) {
          const existing = await this.store.findEventById(claim.eventId);
          if (!existing || existing.status !== 'open') throw new EventCreationConflictError();
          if (!(await verifyHostPin(hostPin, existing.hostCredentialHash))) throw new EventCreationConflictError();
          if (existing.expiresAt.getTime() <= this.now().getTime()) throw new EventCreationConflictError();
          return existing;
        }
        const created = await create();
        await this.store.completeEventCreation(keyHash, created.id);
        return created;
      });
    } else {
      stored = await create();
    }

    const { token } = this.identity.hostEventSessions.issue(stored.id);
    return { event: await this.presentEvent(stored), hostToken: token };
  }

  async getEvent(joinCode: string): Promise<PublicEvent> {
    const stored = await this.requireByJoinCode(joinCode);
    return this.presentEvent(stored);
  }

  async listParticipants(joinCode: string): Promise<PublicParticipant[]> {
    const stored = await this.requireByJoinCode(joinCode);
    const [rows, assignments, decks, completions] = await Promise.all([
      this.store.listParticipants(stored.id),
      this.store.listAssignments(stored.id),
      this.store.listDecks(stored.id),
      this.store.listChallengeCompletions(stored.id),
    ]);
    const byParticipant = assignmentMap(assignments);
    const decksByParticipant = decksMap(decks);
    return rows.map((row) =>
      toPublicParticipant(
        row,
        byParticipant.get(row.id),
        decksByParticipant.get(row.id) ?? [],
        completions.filter((completion) => completion.participantId === row.id),
      ),
    );
  }

  async getJoinSuggestions(
    joinCode: string,
    query?: string,
  ): Promise<JoinGuestSuggestionsResponse> {
    const stored = await this.requireByJoinCode(joinCode);
    return getJoinSuggestionsForEvent(this.store, stored, query);
  }

  async getJoinGuestDecks(
    joinCode: string,
    guestProfileId: string,
  ): Promise<{
    guest: JoinGuestSuggestion;
    decks: JoinSavedDeckSuggestion[];
  }> {
    const stored = await this.requireByJoinCode(joinCode);
    const publicEvent = await this.presentEvent(stored);
    return getJoinGuestDecksForEvent(
      this.store,
      stored,
      publicEvent,
      guestProfileId,
    );
  }

  async joinEvent(
    joinCode: string,
    displayName: string,
    decks?: DeckDraft[],
    options?: JoinEventOptions,
  ): Promise<JoinEventResult> {
    let stored = await this.requireByJoinCode(joinCode);
    if (
      stored.status !== EventStatus.Open ||
      (stored.tournamentState &&
        stored.tournamentState.phase !== 'registration')
    ) {
      throw new EventNotJoinableError();
    }
    const publicEvent = await this.presentEvent(stored);
    const authenticatedAccount = await tryResolveAuthenticatedAccount(
      this.store,
      this.identity,
      options?.accountToken,
    );

    let guestProfileId: string | null = null;
    let userAccountId: string | null = authenticatedAccount?.id ?? null;
    let savedDeckProfileId: string | null = null;
    let resolvedDisplayName = displayName;
    let resolvedDecks = decks;

    if (options?.guestProfileId) {
      if (!stored.playgroupId) {
        throw new GuestProfileNotFoundError();
      }
      const guest = await this.store.findGuestProfileById(
        options.guestProfileId,
      );
      if (
        !guest ||
        guest.playgroupId !== stored.playgroupId ||
        guest.archivedAt !== null
      ) {
        throw new GuestProfileNotFoundError();
      }
      if (userAccountId && guest.linkedUserAccountId && guest.linkedUserAccountId !== userAccountId) {
        throw new InvalidEventInputError('This saved player is linked to a different account.');
      }
      guestProfileId = guest.id;
      if (!userAccountId && guest.linkedUserAccountId) {
        userAccountId = guest.linkedUserAccountId;
      }
      if (!resolvedDisplayName.trim()) {
        resolvedDisplayName = guest.displayName;
      }
      if (options.savedDeckProfileId) {
        const savedDeck = await this.store.findSavedDeckProfileById(
          options.savedDeckProfileId,
        );
        if (
          !savedDeck ||
          savedDeck.guestProfileId !== guest.id ||
          savedDeck.archivedAt !== null ||
          !isSavedDeckCompatibleWithEvent(
            toPublicSavedDeckProfile(savedDeck),
            publicEvent,
          )
        ) {
          throw new InvalidEventInputError(
            'That saved deck configuration is not valid for this event.',
          );
        }
        savedDeckProfileId = savedDeck.id;
        if (!resolvedDecks || resolvedDecks.length === 0) {
          const deckSuggestion = toPublicSavedDeckProfile(savedDeck);
          resolvedDecks = [
            {
              name: deckSuggestion.deckName ?? deckSuggestion.commanderName,
              poolId: deckSuggestion.poolId,
              preference: 'preferred',
              commanders:
                deckSuggestion.commanders.length > 0
                  ? deckSuggestion.commanders
                  : [],
            },
          ];
        }
      }
      await this.store.updateGuestProfile(guest.id, {
        lastSeenAt: this.now(),
      });
    }

    const name = assertDisplayName(resolvedDisplayName);

    if (
      !guestProfileId &&
      stored.playgroupId &&
      options?.rememberMe === true
    ) {
      const existingGuests = await this.store.listGuestProfilesByPlaygroup(
        stored.playgroupId,
      );
      const exactMatch = existingGuests.find(
        (g) => g.displayName.toLowerCase() === name.toLowerCase(),
      );
      if (exactMatch && (!exactMatch.linkedUserAccountId || exactMatch.linkedUserAccountId === userAccountId)) {
        guestProfileId = exactMatch.id;
        await this.store.updateGuestProfile(exactMatch.id, {
          lastSeenAt: this.now(),
        });
      } else {
        const createdGuest = await this.store.insertGuestProfile({
          playgroupId: stored.playgroupId,
          displayName: name,
          linkedUserAccountId: userAccountId,
          lastSeenAt: this.now(),
        });
        guestProfileId = createdGuest.id;
      }
    }

    const validatedDecks =
      resolvedDecks && resolvedDecks.length > 0
        ? assertDecks(resolvedDecks)
        : [];

    if (
      stored.playgroupId &&
      guestProfileId &&
      validatedDecks.length > 0 &&
      options?.rememberMe !== false
    ) {
      const syncedDeckId = await syncGuestDecksOnJoinOrUpdate(this.store, {
        playgroupId: stored.playgroupId,
        guestProfileId,
        event: stored,
        decks: validatedDecks,
        explicitSavedDeckProfileId: savedDeckProfileId ?? undefined,
        now: this.now(),
      });
      if (syncedDeckId) {
        savedDeckProfileId = syncedDeckId;
      }
    }

    const participant = await this.store.insertParticipant({
      eventId: stored.id,
      displayName: name,
      userAccountId,
      guestProfileId,
      savedDeckProfileId,
    });
    const storedDecks =
      validatedDecks.length > 0
        ? await this.store.replaceDecks(
            participant.id,
            validatedDecks.map((row) => ({
              participantId: participant.id,
              ...row,
            })),
          )
        : [];
    const session = this.identity.participantSessions.issue({
      eventId: stored.id,
      participantId: participant.id,
    });
    await this.track(stored.id, 'joined_event');
    const enabledLimited = stored.limitedModeConfigs.filter((row) => row.enabled);
    let joinedParticipant = participant;
    if (enabledLimited.length === 1) {
      joinedParticipant = await this.store.updateParticipant(participant.id, {
        status: participant.status,
        readyAt: participant.readyAt,
        limitedQueueMode: enabledLimited[0]!.mode,
        limitedQueuedAt: this.now(),
      });
      await this.track(stored.id, 'limited_queued');
    }
    if (stored.operationMode === 'ROUNDS' && stored.roundState) {
      const people = await this.store.listParticipants(stored.id);
      stored = await this.store.updateEvent(stored.id, {
        roundState: syncRoundParticipants(stored.roundState, people),
      });
    }
    return {
      event: await this.presentEvent(stored),
      participant: toPublicParticipant(joinedParticipant, undefined, storedDecks),
      token: session.token,
    };
  }

  async setDecks(
    joinCode: string,
    participantToken: string,
    decks: DeckDraft[],
  ): Promise<PublicParticipant> {
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    if (
      participant.status !== ParticipantStatus.Joined &&
      participant.status !== ParticipantStatus.Ready &&
      participant.status !== ParticipantStatus.Paused
    ) {
      throw new InvalidParticipantTransitionError(
        'Deck lists can only change while waiting, ready, or paused.',
      );
    }
    const validatedDecks = assertDecks(decks);
    const storedDecks = await this.store.replaceDecks(
      participant.id,
      validatedDecks.map((row) => ({
        participantId: participant.id,
        ...row,
      })),
    );
    if (stored.playgroupId && participant.guestProfileId) {
      const syncedId = await syncGuestDecksOnJoinOrUpdate(this.store, {
        playgroupId: stored.playgroupId,
        guestProfileId: participant.guestProfileId,
        event: stored,
        decks: validatedDecks,
        now: this.now(),
      });
      if (syncedId && syncedId !== participant.savedDeckProfileId) {
        await this.store.updateParticipant(participant.id, {
          status: participant.status,
          readyAt: participant.readyAt,
          savedDeckProfileId: syncedId,
        });
      }
    }
    const assignments = await this.store.listAssignments(stored.id);
    const seat = assignments.find((row) => row.participantId === participant.id);
    return toPublicParticipant(participant, seat, storedDecks);
  }

  async unlockHost(
    joinCode: string,
    hostPin: string,
  ): Promise<HostUnlockResult> {
    const stored = await this.requireByJoinCode(joinCode);
    const pin = assertHostPin(hostPin);
    const ok = await verifyHostPin(pin, stored.hostCredentialHash);
    if (!ok) {
      throw new InvalidHostPinError();
    }
    const { token } = this.identity.hostEventSessions.issue(stored.id);
    return { event: await this.presentEvent(stored), hostToken: token };
  }

  async verifyHostToken(joinCode: string, token: string): Promise<PublicEvent> {
    const stored = await this.requireHostToken(joinCode, token);
    return this.presentEvent(stored);
  }

  async getMe(
    joinCode: string,
    participantToken: string,
  ): Promise<{ event: PublicEvent; participant: PublicParticipant }> {
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    const assignments = await this.store.listAssignments(stored.id);
    const seat = assignments.find((row) => row.participantId === participant.id);
    return {
      event: await this.presentEvent(stored),
      participant: await this.present(participant, seat),
    };
  }

  async getTreacheryRole(
    joinCode: string,
    participantToken: string,
  ): Promise<TreacheryRoleAssignment> {
    const stored = await this.requireByJoinCode(joinCode);
    if (stored.gameMode !== 'treachery') {
      throw new InvalidParticipantTransitionError(
        'This event does not use Treachery roles.',
      );
    }
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    const own = await this.store.findActiveTreacheryAssignment(
      stored.id,
      participant.id,
    );
    if (!own) {
      throw new PodNotFoundError();
    }
    const podAssignments = (await this.store.listAssignments(stored.id)).filter(
      (row) => row.podId === own.podId && row.treacheryRole,
    );
    const leader = podAssignments.find(
      (row) => row.treacheryRole === 'leader',
    );
    if (!leader) {
      throw new Error('Treachery pod has no Leader.');
    }
    return {
      podId: own.podId,
      role: own.role,
      identity: requireTreacheryIdentity(own.identityId),
      unveiled: Boolean(own.unveiledAt),
      leaderParticipantId: leader.participantId,
      distribution: treacheryDistribution(
        podAssignments.map((row) => row.treacheryRole!),
      ),
    };
  }

  async unveilTreacheryIdentity(
    joinCode: string,
    participantToken: string,
  ): Promise<TreacheryRoleAssignment> {
    const current = await this.getTreacheryRole(joinCode, participantToken);
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    const active = await this.store.findActiveTreacheryAssignment(
      stored.id,
      participant.id,
    );
    if (active?.podStatus !== 'playing') {
      throw new InvalidParticipantTransitionError(
        'An identity can only be unveiled after the game starts.',
      );
    }
    await this.store.unveilTreacheryIdentity(current.podId, participant.id);
    await this.track(stored.id, 'identity_unveiled');
    return { ...current, unveiled: true };
  }

  async setReady(
    joinCode: string,
    participantToken: string,
    ready: boolean,
  ): Promise<PublicParticipant> {
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );

    if (ready) {
      if (participant.limitedQueueMode) {
        if (
          participant.status !== ParticipantStatus.Joined &&
          participant.status !== ParticipantStatus.Paused &&
          participant.status !== ParticipantStatus.Ready
        ) {
          throw new InvalidParticipantTransitionError(
            'Only a player in the lobby can mark themselves ready.',
          );
        }
        if (participant.status === ParticipantStatus.Ready) {
          return this.present(participant);
        }
        const updated = await this.store.updateParticipant(participant.id, {
          status: ParticipantStatus.Ready,
          readyAt: this.now(),
        });
        await this.track(stored.id, 'became_ready');
        return this.present(updated);
      }
      if (
        participant.status !== ParticipantStatus.Joined &&
        participant.status !== ParticipantStatus.Paused
      ) {
        throw new InvalidParticipantTransitionError(
          'Only waiting or paused players can mark themselves ready.',
        );
      }
      const updated = await this.store.updateParticipant(participant.id, {
        status: ParticipantStatus.Ready,
        readyAt: new Date(),
      });
      await this.track(stored.id, 'became_ready');
      return this.present(updated);
    }

    if (participant.status !== ParticipantStatus.Ready) {
      throw new InvalidParticipantTransitionError(
        'Only ready players can step back from the queue.',
      );
    }
    const updated = await this.store.updateParticipant(participant.id, {
      status: ParticipantStatus.Joined,
      readyAt: null,
    });
    return this.present(updated);
  }

  async setPaused(
    joinCode: string,
    participantToken: string,
    paused: boolean,
  ): Promise<PublicParticipant> {
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );

    if (paused) {
      if (participant.limitedQueueMode) {
        throw new InvalidParticipantTransitionError(
          'Leave the Limited queue before pausing normal matchmaking.',
        );
      }
      if (
        participant.status !== ParticipantStatus.Joined &&
        participant.status !== ParticipantStatus.Ready
      ) {
        throw new InvalidParticipantTransitionError(
          'Only waiting or ready players can pause.',
        );
      }
      const updated = await this.store.updateParticipant(participant.id, {
        status: ParticipantStatus.Paused,
        readyAt: null,
      });
      await this.track(stored.id, 'paused');
      return this.present(updated);
    }

    if (participant.status !== ParticipantStatus.Paused) {
      throw new InvalidParticipantTransitionError(
        'Only paused players can return to the floor.',
      );
    }
    const updated = await this.store.updateParticipant(participant.id, {
      status: ParticipantStatus.Joined,
      readyAt: null,
    });
    return this.present(updated);
  }

  async leaveEvent(
    joinCode: string,
    participantToken: string,
  ): Promise<PublicParticipant> {
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    if (
      participant.status !== ParticipantStatus.Joined &&
      participant.status !== ParticipantStatus.Ready &&
      participant.status !== ParticipantStatus.Paused &&
      participant.status !== ParticipantStatus.Matched
    ) {
      throw new InvalidParticipantTransitionError(
        'Players in a game stay until the host finishes the table.',
      );
    }
    if (participant.status === ParticipantStatus.Matched) {
      const assignments = await this.store.listAssignments(stored.id);
      const seat = assignments.find((row) => row.participantId === participant.id);
      if (seat?.podStatus === 'playing') {
        throw new InvalidParticipantTransitionError(
          'Players in a game stay until the host finishes the table.',
        );
      }
      if (seat) {
        const pod = await this.store.findActivePodByTableId(stored.id, seat.tableId);
        if (pod) {
          await this.store.cancelPod(pod.id);
        }
      }
    }
    const updated = await this.store.updateParticipant(participant.id, {
      status: ParticipantStatus.Left,
      readyAt: null,
      limitedQueueMode: null,
      limitedQueuedAt: null,
    });
    await this.track(stored.id, 'left_event');
    return this.present(updated);
  }

  /**
   * The host's broom. A player whose phone lost its seat key rejoins as someone
   * new, and the roster is left holding a name nobody is behind — matching would
   * keep seating that ghost. Only the host can sweep it, and only once the table
   * it sits at is done, so a live game is never pulled apart underneath the
   * players who are still at it.
   */
  async removeParticipant(
    joinCode: string,
    hostToken: string,
    participantId: string,
  ): Promise<PublicParticipant> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const participant = await this.store.findParticipantById(participantId);
    if (!participant || participant.eventId !== stored.id) {
      throw new ParticipantNotFoundError();
    }
    if (participant.status === ParticipantStatus.Playing) {
      throw new InvalidParticipantTransitionError(
        'Finish or cancel the table before removing a player seated at it.',
      );
    }
    const assignments = await this.store.listAssignments(stored.id);
    const seat = assignments.find((row) => row.participantId === participant.id);
    if (seat) {
      if (seat.podStatus === 'playing') {
        throw new InvalidParticipantTransitionError(
          'Finish or cancel the table before removing a player seated at it.',
        );
      }
      // A pod is dealt as a whole, so the rest of the seats go back to the
      // queue to be matched again rather than playing a hand short.
      await this.store.cancelPod(seat.podId);
    }
    const updated = await this.store.updateParticipant(participant.id, {
      status: ParticipantStatus.Left,
      readyAt: null,
      limitedQueueMode: null,
      limitedQueuedAt: null,
    });
    await this.track(stored.id, 'left_event');
    return this.present(updated);
  }

  async getSnapshot(joinCode: string): Promise<EventSnapshot> {
    const stored = await this.requireByJoinCode(joinCode);
    const [event, participants, tables, sessions, people, games] =
      await Promise.all([
      this.presentEvent(stored),
      this.listParticipants(joinCode),
      this.listTablesByEventId(stored.id),
      this.store.listLimitedSessions(stored.id),
      this.store.listParticipants(stored.id),
      this.store.listCompletedGames(stored.id),
    ]);
    return {
      event,
      participants,
      tables,
      gameDurationHint: buildGameDurationHint(games, stored.gameMode),
      limitedQueues: limitedQueueSummaries(stored, people),
      limitedSessions: sessions.map((session) =>
        toPublicLimitedSession(session, this.now()),
      ),
    };
  }

  /**
   * Canonical event state plus pod activity timestamps for the public TV
   * projection. Does not authorize the caller — DisplayService gates access.
   */
  async getDisplaySource(joinCode: string): Promise<{
    eventId: string;
    joinCode: string;
    snapshot: EventSnapshot;
    pods: Array<{
      tableId: string;
      tableLabel: string;
      status: 'formed' | 'playing';
      playerNames: string[];
      poolId?: string;
      createdAt: Date;
      playingStartedAt?: Date;
    }>;
  }> {
    const stored = await this.requireByJoinCode(joinCode);
    const snapshot = await this.getSnapshot(joinCode);
    const pods = [];
    for (const table of snapshot.tables) {
      if (table.seatedNames.length === 0 && table.status !== 'occupied') {
        continue;
      }
      const pod = await this.store.findActivePodByTableId(stored.id, table.id);
      if (!pod) {
        continue;
      }
      pods.push({
        tableId: table.id,
        tableLabel: table.label,
        status: (pod.status === 'playing' ? 'playing' : 'formed') as
          | 'formed'
          | 'playing',
        playerNames: pod.playerNames,
        ...(pod.poolId ? { poolId: pod.poolId } : {}),
        createdAt: pod.createdAt ?? stored.createdAt,
        ...(pod.status === 'playing'
          ? {
              playingStartedAt:
                pod.playingStartedAt ??
                pod.createdAt ??
                stored.createdAt,
            }
          : {}),
      });
    }
    return {
      eventId: stored.id,
      joinCode: stored.joinCode,
      snapshot,
      pods,
    };
  }

  async findEventIdByJoinCode(joinCode: string): Promise<string | undefined> {
    const stored = await this.store.findEventByJoinCode(
      normalizeJoinCode(joinCode),
    );
    return stored?.id;
  }

  async getJoinCodeByEventId(eventId: string): Promise<string | undefined> {
    const stored = await this.store.findEventById(eventId);
    return stored?.joinCode;
  }

  async joinLimitedQueue(
    joinCode: string,
    participantToken: string,
    mode: LimitedMode,
  ): Promise<EventSnapshot> {
    const stored = await this.requireByJoinCode(joinCode);
    requireEnabledLimitedConfig(stored, mode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    if (
      participant.status !== ParticipantStatus.Joined &&
      participant.status !== ParticipantStatus.Ready &&
      participant.status !== ParticipantStatus.Paused
    ) {
      throw new InvalidParticipantTransitionError(
        'Only an unseated player can join a Limited queue.',
      );
    }
    await this.store.updateParticipant(participant.id, {
      status: ParticipantStatus.Joined,
      readyAt: null,
      limitedQueueMode: mode,
      limitedQueuedAt: this.now(),
    });
    await this.track(stored.id, 'limited_queued');
    return this.getSnapshot(joinCode);
  }

  async leaveLimitedQueue(
    joinCode: string,
    participantToken: string,
  ): Promise<EventSnapshot> {
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    if (!participant.limitedQueueMode) {
      throw new InvalidParticipantTransitionError(
        'This player is not in a Limited queue.',
      );
    }
    await this.store.updateParticipant(participant.id, {
      status: ParticipantStatus.Joined,
      readyAt: null,
      limitedQueueMode: null,
      limitedQueuedAt: null,
    });
    return this.getSnapshot(joinCode);
  }

  async createLimitedSession(
    joinCode: string,
    hostToken: string,
    input: {
      mode: LimitedMode;
      participantCount?: number;
      allowUndersizedLaunch?: boolean;
      label?: string;
      draftTableIds?: string[];
    },
  ): Promise<PublicLimitedSession> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const config = requireEnabledLimitedConfig(stored, input.mode);
    return toPublicLimitedSession(
      await this.createLimitedSessionFromQueue(stored, config, {
        participantCount: input.participantCount,
        allowUndersizedLaunch: input.allowUndersizedLaunch,
        label: input.label,
        draftTableIds: input.draftTableIds,
        automatic: false,
      }),
    );
  }

  async assignLimitedTables(
    joinCode: string,
    hostToken: string,
    input: { mode: LimitedMode; draftTableIds?: string[] },
  ): Promise<{ session: PublicLimitedSession; snapshot: EventSnapshot }> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const config = requireEnabledLimitedConfig(event, input.mode);
    const podSize = config.preferredCohortSize ?? config.minCohortSize;
    const allTables = (await this.store.listTables(event.id))
      .sort(
        (left, right) =>
          left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
      );
    let groups = limitedTableGroups(allTables, config.mode !== 'SEALED', podSize);
    const requested = input.draftTableIds?.filter((id) => id.length > 0);
    if (requested?.length) {
      groups = groups.filter(group => group.some(table => requested.includes(table.id)));
      if (requested.some(id => !groups.some(group => group.some(table => table.id === id)))) {
        throw new InvalidEventInputError('A requested draft table is unavailable.');
      }
    }
    if (groups.length === 0) {
      throw new InvalidParticipantTransitionError(
        'There is no free table to assign. Free a table, then try again.',
      );
    }
    const needed = limitedTablesNeeded(podSize, groups.length);
    const ready = (await this.limitedQueue(event.id, config.mode)).filter(
      (person) => person.status === ParticipantStatus.Ready,
    ).length;
    if (ready < needed) {
      throw new InvalidParticipantTransitionError(
        `${ready} of ${needed} players are ready. ${groups.length} ${
          groups.length === 1 ? 'table needs' : 'tables each need'
        } ${podSize}.`,
      );
    }
    let first: PublicLimitedSession | undefined;
    for (const group of groups) {
      const created = await this.createLimitedSessionFromQueue(event, config, {
        participantCount: podSize,
        draftTableIds: group.map(table => table.id),
        automatic: false,
        readyOnly: true,
        leaveSeatsOpen: true,
      });
      const updated = await this.store.updateLimitedSessionPhase(created.id, {
        status: 'SEATING',
        startedAt: this.now(),
      });
      await this.track(event.id, 'limited_phase_changed');
      first ??= toPublicLimitedSession(updated);
    }
    return {
      session: first!,
      snapshot: await this.getSnapshot(joinCode),
    };
  }

  /**
   * Temporary host-only stand-ins for an empty draft table.
   * Not gated on the dev server flag so a phone build can use it.
   * Remove this before a public launch.
   */
  async addLimitedFakePlayers(
    joinCode: string,
    hostToken: string,
    input: { mode: LimitedMode; count: number },
  ): Promise<EventSnapshot> {
    const event = await this.requireHostToken(joinCode, hostToken);
    requireEnabledLimitedConfig(event, input.mode);
    if (!Number.isInteger(input.count) || input.count < 1 || input.count > 8) {
      throw new InvalidEventInputError('Add between 1 and 8 fake players.');
    }
    const people = await this.store.listParticipants(event.id);
    const taken = new Set(people.map((person) => person.displayName.toLowerCase()));
    const now = this.now();
    for (let index = 0; index < input.count; index += 1) {
      const bot = await this.store.insertParticipant({
        eventId: event.id,
        displayName: nextBotName(taken),
        isBot: true,
        status: ParticipantStatus.Joined,
      });
      await this.store.updateParticipant(bot.id, {
        status: ParticipantStatus.Joined,
        readyAt: null,
        limitedQueueMode: input.mode,
        limitedQueuedAt: now,
      });
    }
    await this.track(event.id, 'limited_queued');
    return this.getSnapshot(joinCode);
  }

  /**
   * Moves only fake players through the current Limited gate.
   * The human still has to tap their own Ready, seat, and confirmations.
   */
  async advanceLimitedFakes(
    joinCode: string,
    hostToken: string,
    input: {
      action: 'ready' | 'seat' | 'seated' | 'ack' | 'report';
      mode?: LimitedMode;
      sessionId?: string;
    },
  ): Promise<EventSnapshot> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const people = await this.store.listParticipants(event.id);
    const bots = new Set(
      people.filter((person) => person.isBot).map((person) => person.id),
    );
    if (input.action === 'ready') {
      if (!input.mode || !isLimitedMode(input.mode)) {
        throw new InvalidEventInputError('Choose the Limited lobby to ready.');
      }
      const now = this.now();
      for (const person of people) {
        if (
          !person.isBot ||
          person.limitedQueueMode !== input.mode ||
          person.status === ParticipantStatus.Ready
        ) {
          continue;
        }
        if (
          person.status !== ParticipantStatus.Joined &&
          person.status !== ParticipantStatus.Paused
        ) {
          continue;
        }
        await this.store.updateParticipant(person.id, {
          status: ParticipantStatus.Ready,
          readyAt: now,
          limitedQueueMode: person.limitedQueueMode,
          limitedQueuedAt: person.limitedQueuedAt,
        });
      }
      return this.getSnapshot(joinCode);
    }

    const session = input.sessionId
      ? await this.requireLimitedSession(event.id, input.sessionId)
      : (await this.store.listLimitedSessions(event.id)).find(
          (candidate) => !['COMPLETED', 'CANCELLED'].includes(candidate.status),
        );
    if (!session) {
      throw new InvalidParticipantTransitionError(
        'There is no Limited pod for the fake players to move.',
      );
    }
    if (input.action === 'seat' || input.action === 'seated') {
      if (session.status !== 'SEATING') {
        throw new InvalidParticipantTransitionError(
          'Fake players can only take seats while the pod is choosing chairs.',
        );
      }
      let seats: LimitedSeatState[] = session.participants.map(toSeatState);
      const seatCount = session.preferredCohortSize ?? session.minCohortSize;
      if (input.action === 'seat') {
        for (const row of seats) {
          if (!bots.has(row.participantId) || row.dropped || row.seat != null) {
            continue;
          }
          const taken = new Set(
            seats
              .filter((seat) => !seat.dropped && seat.seat != null)
              .map((seat) => seat.seat),
          );
          let open = 0;
          for (let seat = 1; seat <= seatCount; seat += 1) {
            if (!taken.has(seat)) {
              open = seat;
              break;
            }
          }
          if (!open) break;
          seats = applyLimitedSeatChoice(seats, row.participantId, open, seatCount);
        }
      } else {
        for (const row of [...seats]) {
          if (
            !bots.has(row.participantId) ||
            row.dropped ||
            row.seat == null ||
            row.seated
          ) {
            continue;
          }
          seats = confirmLimitedSeat(seats, row.participantId);
        }
      }
      await this.store.saveLimitedTableFlow(session.id, {
        seats: seats.map((row) => ({
          participantId: row.participantId,
          draftSeat: row.seat,
          seated: row.seated,
        })),
      });
      return this.getSnapshot(joinCode);
    }
    if (input.action === 'ack') {
      if (session.status !== 'DRAFTING' && session.status !== 'DECKBUILDING') {
        throw new InvalidParticipantTransitionError(
          'Fake players can only confirm a draft or a deck that is already running.',
        );
      }
      const activeIds = session.participants
        .filter((row) => row.status !== 'DROPPED')
        .map((row) => row.participantId);
      let acked = [...session.phaseAcks];
      for (const id of activeIds) {
        if (!bots.has(id) || acked.includes(id)) continue;
        acked = recordLimitedPhaseAck(acked, id, activeIds).acked;
      }
      await this.store.saveLimitedTableFlow(session.id, { phaseAcks: acked });
      const complete = activeIds.every((id) => acked.includes(id));
      if (complete && session.status === 'DRAFTING') {
        await this.moveLimitedPhase(event, session.id, 'DECKBUILDING');
      } else if (complete && session.status === 'DECKBUILDING') {
        await this.beginLimitedRound(
          event,
          (await this.store.findLimitedSessionById(session.id))!,
        );
      }
      return this.getSnapshot(joinCode);
    }
    if (session.status !== 'ROUND_ACTIVE') {
      throw new InvalidParticipantTransitionError(
        'Fake matches can only be finished during a round.',
      );
    }
    const round = session.rounds.find(
      (candidate) => candidate.number === session.currentRound,
    );
    const wins = session.matchStructure === 'BO1' ? 1 : 2;
    for (const match of round?.matches ?? []) {
      if (match.outcome || !match.playerBId) continue;
      if (!bots.has(match.playerAId) || !bots.has(match.playerBId)) continue;
      await this.store.finalizeLimitedMatchResult({
        matchId: match.id,
        outcome: 'PLAYER_A_WIN',
        playerAGameWins: wins,
        playerBGameWins: 0,
        reportedAt: this.now(),
        correctedByParticipantId: match.playerAId,
      });
      await this.track(event.id, 'limited_result_reported');
    }
    await this.progressLimitedRound(event.id, session.id);
    return this.getSnapshot(joinCode);
  }

  async setLimitedSeatLayout(
    joinCode: string,
    participantToken: string,
    sessionId: string,
    layout: 'square' | 'long',
  ): Promise<PublicLimitedSession> {
    const event = await this.requireByJoinCode(joinCode);
    await this.requireParticipant(event.id, participantToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status !== 'SEATING') {
      throw new InvalidParticipantTransitionError(
        'The table layout can only change while everyone is choosing chairs.',
      );
    }
    const seatCount = session.preferredCohortSize ?? session.minCohortSize;
    if (seatCount !== 4) {
      throw new InvalidParticipantTransitionError(
        'A long table is only for a pod of four.',
      );
    }
    const updated = await this.store.saveLimitedTableFlow(session.id, {
      seatLayout: layout,
    });
    return toPublicLimitedSession(updated);
  }

  async claimLimitedSeat(
    joinCode: string,
    participantToken: string,
    sessionId: string,
    seat: number,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(event.id, participantToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status !== 'SEATING') {
      throw new InvalidParticipantTransitionError(
        'Seats can only change while everyone is choosing chairs.',
      );
    }
    const seatCount = session.preferredCohortSize ?? session.minCohortSize;
    let next;
    try {
      next = applyLimitedSeatChoice(
        session.participants.map(toSeatState),
        participant.id,
        seat,
        seatCount,
      );
    } catch (error) {
      throw new InvalidEventInputError(
        error instanceof Error ? error.message : 'That seat is not available.',
      );
    }
    const updated = await this.store.saveLimitedTableFlow(session.id, {
      seats: next.map((row) => ({
        participantId: row.participantId,
        draftSeat: row.seat,
        seated: row.seated,
      })),
    });
    return toPublicLimitedSession(updated);
  }

  async confirmLimitedSeated(
    joinCode: string,
    participantToken: string,
    sessionId: string,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(event.id, participantToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status !== 'SEATING') {
      throw new InvalidParticipantTransitionError(
        "I'm seated is only used while the pod is choosing chairs.",
      );
    }
    let next;
    try {
      next = confirmLimitedSeat(
        session.participants.map(toSeatState),
        participant.id,
      );
    } catch (error) {
      throw new InvalidEventInputError(
        error instanceof Error ? error.message : 'Choose a seat first.',
      );
    }
    const updated = await this.store.saveLimitedTableFlow(session.id, {
      seats: next.map((row) => ({
        participantId: row.participantId,
        draftSeat: row.seat,
        seated: row.seated,
      })),
    });
    return toPublicLimitedSession(updated);
  }

  async acknowledgeLimitedPhase(
    joinCode: string,
    participantToken: string,
    sessionId: string,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(event.id, participantToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status !== 'DRAFTING' && session.status !== 'DECKBUILDING') {
      throw new InvalidParticipantTransitionError(
        'That confirmation is not open right now.',
      );
    }
    const activeIds = session.participants
      .filter((row) => row.status !== 'DROPPED')
      .map((row) => row.participantId);
    let recorded;
    try {
      recorded = recordLimitedPhaseAck(
        session.phaseAcks,
        participant.id,
        activeIds,
      );
    } catch (error) {
      throw new InvalidParticipantTransitionError(
        error instanceof Error ? error.message : 'You are not in this pod.',
      );
    }
    await this.store.saveLimitedTableFlow(session.id, {
      phaseAcks: recorded.acked,
    });
    if (!recorded.complete) {
      return toPublicLimitedSession(
        (await this.store.findLimitedSessionById(session.id))!,
      );
    }
    if (session.status === 'DRAFTING') {
      return this.moveLimitedPhase(event, session.id, 'DECKBUILDING');
    }
    return this.beginLimitedRound(
      event,
      (await this.store.findLimitedSessionById(session.id))!,
    );
  }

  async launchLimitedSession(
    joinCode: string,
    hostToken: string,
    sessionId: string,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status !== 'FORMING') {
      throw new InvalidParticipantTransitionError(
        'Only a forming Limited session can be launched.',
      );
    }
    try {
      validateLimitedCohortSize(
        session.mode,
        session.participants.filter(
          (participant) => participant.status !== 'DROPPED',
        ).length,
        {
          allowUndersizedLaunch: session.allowUndersizedLaunch,
          preferredCohortSize: session.preferredCohortSize ?? undefined,
          minCohortSize: session.minCohortSize,
          maxCohortSize: session.maxCohortSize ?? undefined,
        },
      );
    } catch (error) {
      throw new InvalidEventInputError(
        error instanceof Error ? error.message : 'Invalid Limited cohort.',
      );
    }
    const updated = await this.store.updateLimitedSessionPhase(session.id, {
      status: 'SEATING',
      startedAt: this.now(),
    });
    await this.track(event.id, 'limited_phase_changed');
    return toPublicLimitedSession(updated);
  }

  async replaceLimitedSessionRoster(
    joinCode: string,
    hostToken: string,
    sessionId: string,
    participantIds: string[],
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status !== 'FORMING') {
      throw new InvalidParticipantTransitionError(
        'Only a forming Limited session can change its roster.',
      );
    }
    if (new Set(participantIds).size !== participantIds.length) {
      throw new InvalidEventInputError(
        'A Limited roster cannot contain the same player twice.',
      );
    }
    const hardMaximum = limitedModeConfig(session.mode).maxCohortSize;
    const maximum =
      hardMaximum === undefined
        ? session.maxCohortSize ?? undefined
        : Math.min(session.maxCohortSize ?? hardMaximum, hardMaximum);
    if (
      participantIds.length < 1 ||
      (maximum !== undefined && participantIds.length > maximum)
    ) {
      throw new InvalidEventInputError(
        maximum === undefined
          ? 'A forming Limited roster needs at least one player.'
          : `A forming Limited roster supports between 1 and ${maximum} players.`,
      );
    }
    const currentIds = new Set(
      session.participants.map((participant) => participant.participantId),
    );
    const people = await this.store.listParticipants(event.id);
    const eligibleIds = new Set(
      people
        .filter(
          (participant) =>
            currentIds.has(participant.id) ||
            participant.limitedQueueMode === session.mode,
        )
        .map((participant) => participant.id),
    );
    if (participantIds.some((participantId) => !eligibleIds.has(participantId))) {
      throw new InvalidEventInputError(
        'Added players must be waiting in this Limited mode queue.',
      );
    }
    const seats =
      session.mode === 'SEALED'
        ? new Map<string, number>()
        : new Map(
            deterministicDraftSeats(participantIds).map((seat) => [
              seat.participantId,
              seat.seat,
            ]),
          );
    const updated = await this.store.replaceLimitedSessionRoster(
      session.id,
      participantIds.map((participantId) => ({
        participantId,
        draftSeat: seats.get(participantId),
      })),
    );
    await this.track(event.id, 'limited_host_override');
    return toPublicLimitedSession(updated, this.now());
  }

  async replaceLimitedDraftTables(
    joinCode: string,
    hostToken: string,
    sessionId: string,
    tableIds: string[],
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.mode === 'SEALED') {
      throw new InvalidEventInputError(
        'Sealed sessions do not use draft-table reservations.',
      );
    }
    const tables = await this.store.listTables(event.id);
    const selectedNumbers = new Set(tables.filter(table => tableIds.includes(table.id) && table.area?.draft).map(table => table.area!.tableNumber));
    const expandedIds = [...new Set([...tableIds, ...tables.filter(table => table.area && selectedNumbers.has(table.area.tableNumber)).map(table => table.id)])];
    if (tableIds.some(id => {
      const table = tables.find(table => table.id === id);
      return table?.area && (!table.area.draft || table.area.draft.seats < session.participants.length);
    })) throw new InvalidEventInputError('Choose a table that seats the complete draft pod.');
    const updated = await this.store.replaceLimitedDraftTables(
      session.id,
      expandedIds,
    );
    await this.track(event.id, 'limited_host_override');
    return toPublicLimitedSession(updated, this.now());
  }

  async advanceLimitedSession(
    joinCode: string,
    hostToken: string,
    sessionId: string,
    status: LimitedSessionStatus,
    durationSeconds?: number,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (
      session.status === 'SEATING' &&
      (status === 'DRAFTING' || status === 'DECKBUILDING') &&
      !everyoneSeated(session.participants.map(toSeatState))
    ) {
      throw new InvalidParticipantTransitionError(
        "Every player has to choose a seat and tap I'm seated before this can start.",
      );
    }
    return this.moveLimitedPhase(event, session.id, status, durationSeconds);
  }

  private async moveLimitedPhase(
    event: StoredEvent,
    sessionId: string,
    status: LimitedSessionStatus,
    durationSeconds?: number,
  ): Promise<PublicLimitedSession> {
    const session = await this.requireLimitedSession(event.id, sessionId);
    const allowed = nextLimitedPhases(session);
    if (!allowed.includes(status)) {
      throw new InvalidParticipantTransitionError(
        `Limited session cannot move from ${session.status} to ${status}.`,
      );
    }
    const config = requireLimitedConfig(event, session.mode);
    const timer =
      status === 'DECKBUILDING'
        ? startLimitedTimer(
            'DECKBUILDING',
            durationSeconds ?? config.deckbuildingMinutes * 60,
            this.now().toISOString(),
          )
        : status === 'DRAFTING'
          ? startLimitedTimer(
              'DRAFTING',
              durationSeconds ?? (config.draftMinutes ?? 50) * 60,
              this.now().toISOString(),
            )
          : null;
    const updated = await this.store.updateLimitedSessionPhase(session.id, {
      status,
      timer,
    });
    await this.track(event.id, 'limited_phase_changed');
    return toPublicLimitedSession(updated);
  }

  async updateLimitedTimer(
    joinCode: string,
    hostToken: string,
    sessionId: string,
    action: 'START' | 'PAUSE' | 'RESUME' | 'ADD',
    input: { durationSeconds?: number; seconds?: number; phase?: LimitedTimerPhase },
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    const now = this.now().toISOString();
    const expectedPhase = timerPhaseForStatus(session.status);
    if (!expectedPhase) {
      throw new InvalidParticipantTransitionError(
        'This Limited phase does not use an authoritative timer.',
      );
    }
    let timer = session.timer;
    try {
      if (action === 'START') {
        const phase = input.phase ?? expectedPhase;
        if (phase !== expectedPhase || !input.durationSeconds) {
          throw new Error('Starting a timer requires a phase and duration.');
        }
        timer = startLimitedTimer(phase, input.durationSeconds, now);
      } else {
        if (!timer) throw new Error('This Limited session has no active timer.');
        timer =
          action === 'PAUSE'
            ? pauseLimitedTimer(timer, now)
            : action === 'RESUME'
              ? resumeLimitedTimer(timer, now)
              : addLimitedTimerSeconds(timer, input.seconds ?? 0);
      }
    } catch (error) {
      throw new InvalidEventInputError(
        error instanceof Error ? error.message : 'Invalid Limited timer action.',
      );
    }
    const updated = await this.store.updateLimitedSessionPhase(session.id, {
      status: session.status,
      timer,
    });
    await this.track(event.id, 'limited_host_override');
    return toPublicLimitedSession(updated);
  }

  async confirmLimitedPlay(
    joinCode: string,
    participantToken: string,
    sessionId: string,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(event.id, participantToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status !== 'ROUND_ACTIVE') {
      throw new InvalidParticipantTransitionError(
        'The table can start playing once the pairings are up.',
      );
    }
    const round = session.rounds.find(
      (candidate) => candidate.number === session.currentRound,
    );
    const match = round?.matches.find(
      (candidate) =>
        candidate.playerAId === participant.id ||
        candidate.playerBId === participant.id,
    );
    if (!match?.playerBId) {
      throw new InvalidParticipantTransitionError(
        'Start play from a match that has an opponent.',
      );
    }
    if (session.timer) {
      return toPublicLimitedSession(session);
    }
    const config = requireLimitedConfig(event, session.mode);
    const updated = await this.store.updateLimitedSessionPhase(session.id, {
      status: session.status,
      timer: startLimitedTimer(
        'ROUND',
        config.roundMinutes * 60,
        this.now().toISOString(),
      ),
    });
    await this.track(event.id, 'limited_phase_changed');
    return toPublicLimitedSession(updated);
  }

  async startLimitedRound(
    joinCode: string,
    hostToken: string,
    sessionId: string,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    return this.beginLimitedRound(event, session);
  }

  private async beginLimitedRound(
    event: StoredEvent,
    session: StoredLimitedSession,
  ): Promise<PublicLimitedSession> {
    if (
      session.status !== 'BETWEEN_ROUNDS' &&
      session.status !== 'DECKBUILDING'
    ) {
      throw new InvalidParticipantTransitionError(
        'A Limited round can only start after deckbuilding or between rounds.',
      );
    }
    const previousRound = session.rounds.at(-1);
    if (
      previousRound &&
      previousRound.matches.some((match) => match.status !== 'COMPLETED')
    ) {
      throw new InvalidParticipantTransitionError(
        'Finish every match before starting the next round.',
      );
    }
    const roundNumber = (session.currentRound ?? 0) + 1;
    if (roundNumber > session.totalRounds) {
      throw new InvalidParticipantTransitionError(
        'All configured Limited rounds have already been played.',
      );
    }
    const paired = pairLimitedRound({
      sessionId: session.id,
      mode: session.mode,
      roundNumber,
      participants: session.participants.map((participant) => ({
        participantId: participant.participantId,
        displayName: participant.displayName,
        dropped: participant.status === 'DROPPED',
        ...(participant.draftSeat != null
          ? { draftSeat: participant.draftSeat }
          : {}),
      })),
      previousMatches: session.rounds.flatMap((round) =>
        round.matches.map(toLimitedMatch),
      ),
      bestOf: session.matchStructure === 'BO1' ? 1 : 3,
    });
    const [eventTables, reservations] = await Promise.all([
      this.store.listTables(event.id), this.store.listActiveTableReservations(event.id),
    ]);
    const draftTableIds = new Set(reservations.filter(reservation => reservation.ownerType === 'LIMITED_SESSION' && reservation.ownerId === session.id).map(reservation => reservation.tableId));
    const tables = eventTables
      .filter(
        (table) =>
          table.status === PhysicalTableStatus.Free ||
          draftTableIds.has(table.id),
      )
      .filter(table => !table.area || table.area.seats >= 2)
      .sort(
        (left, right) =>
          left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
      );
    let tableIndex = 0;
    if (eventTables.some(table => table.area) && tables.length < paired.matches.filter(match => match.playerBId).length) {
      throw new InvalidParticipantTransitionError('Not enough free playing spaces for this round. Free a table and try again.');
    }
    const now = this.now();
    await this.store.createLimitedRound({
      sessionId: session.id,
      number: roundNumber,
      status: 'ACTIVE',
      startedAt: now,
      matches: paired.matches.map((match) => {
        const table =
          match.playerBId && tableIndex < tables.length
            ? tables[tableIndex++]
            : undefined;
        return {
          position: match.position,
          playerAId: match.playerAId,
          playerBId: match.playerBId,
          tableId: table?.id,
          status: match.status === 'COMPLETED' ? 'COMPLETED' : 'PLAYING',
          bestOf: match.bestOf === 1 ? 1 : 3,
          outcome: match.outcome,
          playerAGameWins: match.playerAGameWins,
          playerBGameWins: match.playerBGameWins,
          reportedAt: match.outcome ? now : undefined,
        };
      }),
    });
    await this.store.updateLimitedSessionPhase(session.id, {
      status: 'ROUND_ACTIVE',
      currentRound: roundNumber,
      timer: null,
    });
    await this.track(event.id, 'limited_round_created');
    await this.track(event.id, 'limited_phase_changed');
    return toPublicLimitedSession(
      (await this.store.findLimitedSessionById(session.id))!,
    );
  }

  async reportLimitedProgress(
    joinCode: string, participantToken: string, sessionId: string, matchId: string,
    input: { playerAGameWins: number; playerBGameWins: number; startGame?: boolean; previousGameWins?: unknown },
  ): Promise<PublicLimitedSession> {
    const event = await this.requireByJoinCode(joinCode);
    const reporter = await this.requireParticipant(event.id, participantToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    const match = requireLimitedMatch(session, matchId);
    if (session.status !== 'ROUND_ACTIVE' || match.status !== 'PLAYING' || match.outcome ||
        !match.playerBId || ![match.playerAId, match.playerBId].includes(reporter.id)) {
      throw new InvalidParticipantTransitionError('Only a paired player can update an active Limited match.');
    }
    const a = input?.playerAGameWins, b = input?.playerBGameWins;
    const previousA = match.playerAGameWins ?? 0, previousB = match.playerBGameWins ?? 0;
    const winsNeeded = Math.ceil(match.bestOf / 2);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < previousA || b < previousB ||
        a >= winsNeeded || b >= winsNeeded ||
        (input.startGame !== undefined && typeof input.startGame !== 'boolean')) {
      throw new InvalidEventInputError('Use a nondecreasing, unfinished match score. Report the final result separately.');
    }
    const changed = a !== previousA || b !== previousB;
    if (changed || input.startGame) validatePreviousGameWins(match, input.previousGameWins);
    // A game start is idempotent. A new score waits for the next game's start.
    if (!changed && (!input.startGame || match.currentGameStartedAt)) return toPublicLimitedSession(session, this.now());
    const updated = await this.store.updateLimitedMatchProgress({
      matchId, previousA, previousB, previousStartedAt: match.currentGameStartedAt ?? null,
      playerAGameWins: a, playerBGameWins: b,
      previousGameWinners: match.gameWinners,
      gameWinners: extendLimitedGameWinners(match, { playerAGameWins: a, playerBGameWins: b }),
      currentGameStartedAt: input.startGame ? this.now() : null,
    });
    const fresh = await this.requireLimitedSession(event.id, sessionId);
    const latest = requireLimitedMatch(fresh, matchId);
    if (!updated && (latest.outcome || latest.playerAGameWins !== a || latest.playerBGameWins !== b)) {
      throw new InvalidParticipantTransitionError('The match changed on another device. Refresh before reporting another game.');
    }
    return toPublicLimitedSession(fresh, this.now());
  }

  async reportLimitedResult(
    joinCode: string,
    participantToken: string,
    sessionId: string,
    matchId: string,
    result: LimitedResultInput & { previousGameWins?: unknown },
  ): Promise<PublicLimitedSession> {
    const event = await this.requireByJoinCode(joinCode);
    const reporter = await this.requireParticipant(
      event.id,
      participantToken,
    );
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status !== 'ROUND_ACTIVE') {
      throw new InvalidParticipantTransitionError(
        'Results can only be reported during an active Limited round.',
      );
    }
    const match = requireLimitedMatch(session, matchId);
    if (
      reporter.id !== match.playerAId &&
      reporter.id !== match.playerBId
    ) {
      throw new InvalidParticipantTransitionError(
        'Only a player paired in this match can report its result.',
      );
    }
    if (match.outcome) {
      throw new InvalidParticipantTransitionError(
        'Only the host can correct a reported Limited result.',
      );
    }
    validatePreviousGameWins(match, result.previousGameWins);
    validateLimitedResult(match, result);
    if ((result.outcome === 'PLAYER_A_WIN' || result.outcome === 'PLAYER_B_WIN') &&
        (result.playerAGameWins < (match.playerAGameWins ?? 0) || result.playerBGameWins < (match.playerBGameWins ?? 0))) {
      throw new InvalidParticipantTransitionError('The final score cannot erase an already reported game.');
    }
    const finalized = await this.store.finalizeLimitedMatchResult({
      matchId,
      ...result,
      expected: { ...match },
      gameWinners: extendLimitedGameWinners(match, result),
      reportedAt: this.now(),
      correctedByParticipantId: reporter.id,
    });
    await recordLimitedMatchToHistory(this.store, {
      event,
      session,
      match: finalized.match,
      endedAt: this.now(),
    });
    await this.track(event.id, 'limited_result_reported');
    return this.progressLimitedRound(event.id, session.id);
  }

  async correctLimitedResult(
    joinCode: string,
    hostToken: string,
    sessionId: string,
    matchId: string,
    result: LimitedResultInput & { correctionReason: string },
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    const match = requireLimitedMatch(session, matchId);
    if (!match.outcome || !result.correctionReason.trim()) {
      throw new InvalidEventInputError(
        'A host correction requires an existing result and a reason.',
      );
    }
    validateLimitedResult(match, result);
    const finalized = await this.store.finalizeLimitedMatchResult({
      matchId,
      ...result,
      correctionReason: result.correctionReason.trim(),
      expected: { ...match },
      gameWinners: result.outcome === match.outcome &&
        result.playerAGameWins === match.playerAGameWins && result.playerBGameWins === match.playerBGameWins
        ? match.gameWinners : null,
      reportedAt: this.now(),
    });
    await recordLimitedMatchToHistory(this.store, {
      event,
      session,
      match: finalized.match,
      endedAt: this.now(),
    });
    await this.track(event.id, 'limited_result_corrected');
    return this.progressLimitedRound(event.id, session.id);
  }

  async correctLimitedGames(
    joinCode: string,
    hostToken: string,
    sessionId: string,
    matchId: string,
    input: {
      gameWinners: unknown;
      expectedGameWinners: unknown;
      expectedOutcome: unknown;
      correctionReason: unknown;
    },
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    const match = requireLimitedMatch(session, matchId);
    const recorded = recordedLimitedGames(match);
    if (match.bestOf !== 3 || !match.playerBId || match.outcome === 'BYE' ||
        match.outcome === 'DOUBLE_LOSS' || !recorded.length) {
      throw new InvalidEventInputError('Choose a best-of-three match with recorded games.');
    }

    const winners = input.gameWinners;
    if (!Array.isArray(winners) || winners.length < 1 || winners.length > 3 ||
        !winners.every((winner): winner is LimitedGameWinner => winner === 'A' || winner === 'B')) {
      throw new InvalidEventInputError('Choose a winner for each recorded game.');
    }
    if (input.expectedOutcome !== match.outcome || JSON.stringify(input.expectedGameWinners) !== JSON.stringify(recorded)) {
      throw new LimitedPersistenceConflictError('The game results changed. Close the editor and try again.');
    }

    const playerAGameWins = winners.filter((winner) => winner === 'A').length;
    const playerBGameWins = winners.length - playerAGameWins;
    const outcome = playerAGameWins === 2 ? 'PLAYER_A_WIN' : playerBGameWins === 2 ? 'PLAYER_B_WIN' : null;
    if (winners.length === 3 && winners[0] === winners[1]) {
      throw new InvalidEventInputError('A best-of-three ends after two wins. Clear Game 3 or correct the earlier winners.');
    }

    const wasReported = match.outcome !== null;
    if (!wasReported && (session.status !== 'ROUND_ACTIVE' || session.currentRound !== match.roundNumber ||
        match.status !== 'PLAYING' || winners.length !== recorded.length)) {
      throw new InvalidEventInputError('Correct the games already recorded for this active match.');
    }
    if (!wasReported && !outcome) {
      const updated = await this.store.updateLimitedMatchProgress({
        matchId,
        previousA: match.playerAGameWins ?? 0,
        previousB: match.playerBGameWins ?? 0,
        previousStartedAt: match.currentGameStartedAt ?? null,
        previousGameWinners: match.gameWinners,
        gameWinners: winners,
        playerAGameWins,
        playerBGameWins,
        currentGameStartedAt: match.currentGameStartedAt ?? null,
      });
      if (!updated) {
        throw new LimitedPersistenceConflictError('The game results changed. Close the editor and try again.');
      }
      return toPublicLimitedSession(await this.requireLimitedSession(event.id, sessionId), this.now());
    }

    const correctedOutcome = outcome ?? (match.outcome === 'DRAW' && playerAGameWins === playerBGameWins ? 'DRAW' : null);
    const reason = typeof input.correctionReason === 'string' ? input.correctionReason.trim() : '';
    if (!correctedOutcome || (wasReported && !reason)) {
      throw new InvalidEventInputError('A completed match needs a final score and a correction reason.');
    }
    const correctionReason = reason || 'Corrected previously reported game winners';
    const result = { outcome: correctedOutcome, playerAGameWins, playerBGameWins } as const;
    validateLimitedResult(match, result);
    const endedAt = match.reportedAt ?? this.now();
    const finalized = await this.store.finalizeLimitedMatchResult({
      matchId,
      ...result,
      expected: { ...match },
      gameWinners: winners,
      correctionReason,
      reportedAt: this.now(),
    });
    await recordLimitedMatchToHistory(this.store, { event, session, match: finalized.match, endedAt });
    await this.track(event.id, 'limited_result_corrected');
    return wasReported
      ? toPublicLimitedSession(await this.requireLimitedSession(event.id, sessionId), this.now())
      : this.progressLimitedRound(event.id, sessionId);
  }

  async dropLimitedPlayer(
    joinCode: string,
    token: string,
    sessionId: string,
    participantId?: string,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireByJoinCode(joinCode);
    let dropId: string;
    if (participantId) {
      await this.requireHostToken(joinCode, token);
      dropId = participantId;
    } else {
      dropId = (await this.requireParticipant(event.id, token)).id;
    }
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status === 'COMPLETED' || session.status === 'CANCELLED') {
      throw new InvalidParticipantTransitionError(
        'A completed Limited session cannot accept drops.',
      );
    }
    const member = session.participants.find(
      (participant) => participant.participantId === dropId,
    );
    if (!member || member.status === 'DROPPED') {
      throw new InvalidParticipantTransitionError(
        'That player is not active in this Limited session.',
      );
    }
    await this.store.dropLimitedParticipant(session.id, dropId, this.now());
    const activeMatch = session.rounds
      .at(-1)
      ?.matches.find(
        (match) =>
          match.status !== 'COMPLETED' &&
          (match.playerAId === dropId || match.playerBId === dropId),
      );
    if (activeMatch?.playerBId) {
      const wins = activeMatch.bestOf === 1 ? 1 : 2;
      await this.store.finalizeLimitedMatchResult({
        matchId: activeMatch.id,
        outcome:
          activeMatch.playerAId === dropId
            ? 'PLAYER_B_WIN'
            : 'PLAYER_A_WIN',
        playerAGameWins: activeMatch.playerAId === dropId ? 0 : wins,
        playerBGameWins: activeMatch.playerAId === dropId ? wins : 0,
        gameWinners: [],
        correctionReason: 'Automatic forfeit after player drop',
        reportedAt: this.now(),
      });
    }
    await this.track(event.id, 'limited_participant_dropped');
    const afterDrop = await this.requireLimitedSession(event.id, session.id);
    if (
      afterDrop.participants.filter(
        (participant) => participant.status !== 'DROPPED',
      ).length < 2
    ) {
      const completed = await this.store.finishLimitedSession(
        session.id,
        'COMPLETED',
        this.now(),
      );
      await this.track(event.id, 'limited_session_completed');
      return toPublicLimitedSession(completed);
    }
    return this.progressLimitedRound(event.id, session.id);
  }

  async cancelLimitedSession(
    joinCode: string,
    hostToken: string,
    sessionId: string,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status === 'COMPLETED' || session.status === 'CANCELLED') {
      return toPublicLimitedSession(session);
    }
    const cancelled = await this.store.finishLimitedSession(
      session.id,
      'CANCELLED',
      this.now(),
    );
    await this.track(event.id, 'limited_phase_changed');
    return toPublicLimitedSession(cancelled);
  }

  async completeLimitedSession(
    joinCode: string,
    hostToken: string,
    sessionId: string,
  ): Promise<PublicLimitedSession> {
    const event = await this.requireHostToken(joinCode, hostToken);
    const session = await this.requireLimitedSession(event.id, sessionId);
    if (session.status === 'COMPLETED' || session.status === 'CANCELLED') {
      return toPublicLimitedSession(session, this.now());
    }
    const completed = await this.store.finishLimitedSession(
      session.id,
      'COMPLETED',
      this.now(),
    );
    await this.track(event.id, 'limited_session_completed');
    await this.track(event.id, 'limited_host_override');
    return toPublicLimitedSession(completed, this.now());
  }

  async startTournament(
    joinCode: string,
    hostToken: string,
  ): Promise<PublicEvent> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const registration = this.requireTournament(stored);
    if (registration.phase !== 'registration') {
      throw new InvalidParticipantTransitionError(
        'This tournament has already started.',
      );
    }
    const people = await this.store.listParticipants(stored.id);
    const allowBots = Boolean(this.options.isDev);
    const entrantIds = people
      .filter(
        (person) =>
          (allowBots || !person.isBot) &&
          person.status === ParticipantStatus.Ready &&
          !person.limitedQueueMode,
      )
      .map((person) => person.id);
    if (entrantIds.length < 2) {
      throw new InvalidParticipantTransitionError(
        'At least two ready players are required to start a tournament.',
      );
    }
    let tournamentState: TournamentState;
    try {
      tournamentState = startTournament(
        registration,
        entrantIds,
        this.now().toISOString(),
      );
    } catch (error) {
      throw new InvalidEventInputError(
        error instanceof Error ? error.message : 'Could not start tournament.',
      );
    }
    await this.store.updateEvent(stored.id, { tournamentState });
    await this.scheduleTournamentMatches(stored.id, tournamentState);
    const updated = await this.store.findEventById(stored.id);
    if (!updated) {
      throw new EventNotFoundError();
    }
    return this.presentEvent(updated);
  }

  async reportTournamentResult(
    joinCode: string,
    hostToken: string,
    matchId: string,
    winnerParticipantId: string,
    expectedGameId?: string,
  ): Promise<PublicEvent> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const tournamentState = this.requireTournament(stored);
    const match = tournamentState.rounds
      .flatMap((round) => round.matches)
      .find((candidate) => candidate.id === matchId);
    if (
      !match?.podId ||
      !match.tableId ||
      match.status !== 'playing'
    ) {
      throw new InvalidParticipantTransitionError(
        'That tournament match is not ready for a result.',
      );
    }
    if (!match.participantIds.includes(winnerParticipantId)) {
      throw new InvalidEventInputError(
        'The winner must be a player in this tournament match.',
      );
    }
    const pod = await this.store.findActivePodByTableId(
      stored.id,
      match.tableId,
    );
    if (!pod || pod.id !== match.podId) {
      throw new PodNotFoundError();
    }
    if (expectedGameId && pod.id !== expectedGameId) {
      throw new InvalidParticipantTransitionError('This game has changed.');
    }
    const winsNeeded = Math.ceil(match.bestOf / 2);
    const seriesComplete =
      (match.seriesWins?.[winnerParticipantId] ?? 0) + 1 >= winsNeeded;
    const assignments = await this.store.listAssignments(stored.id);
    const seatDecks = new Map(
      assignments
        .filter((a) => a.podId === pod.id)
        .map((a) => [
          a.participantId,
          {
            deckName: a.deckName,
            poolId: a.poolId,
            commanders: a.commanders,
          },
        ]),
    );
    await this.store.completePod(pod.id, {
      winnerParticipantId,
      requeue: !seriesComplete,
    });
    await recordPodCompletionToHistory(this.store, {
      event: stored,
      podId: pod.id,
      memberIds: pod.memberIds,
      poolId: pod.poolId,
      winnerParticipantId,
      startedAt: pod.playingStartedAt ?? pod.createdAt ?? null,
      endedAt: this.now(),
      seatDecks,
    });
    const recorded = recordTournamentGame(
      tournamentState,
      matchId,
      winnerParticipantId,
      this.now().toISOString(),
    );
    const next = recorded.state;
    await this.store.updateEvent(stored.id, { tournamentState: next });
    await this.scheduleTournamentMatches(stored.id, next);
    await this.track(stored.id, 'game_finished');
    const updated = await this.store.findEventById(stored.id);
    if (!updated) {
      throw new EventNotFoundError();
    }
    return this.presentEvent(updated);
  }

  async setTournamentMatchBestOf(
    joinCode: string,
    hostToken: string,
    matchId: string,
    bestOf: SeriesLength,
  ): Promise<PublicEvent> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    let tournamentState: TournamentState;
    try {
      tournamentState = setTournamentMatchBestOf(
        this.requireTournament(stored),
        matchId,
        bestOf,
      );
    } catch (error) {
      throw new InvalidEventInputError(
        error instanceof Error ? error.message : 'Could not update series length.',
      );
    }
    await this.store.updateEvent(stored.id, { tournamentState });
    const updated = await this.store.findEventById(stored.id);
    if (!updated) {
      throw new EventNotFoundError();
    }
    return this.presentEvent(updated);
  }

  async listTables(joinCode: string): Promise<PublicTable[]> {
    const stored = await this.requireByJoinCode(joinCode);
    return this.listTablesByEventId(stored.id);
  }

  async addTables(
    joinCode: string,
    hostToken: string,
    input: AddTablesInput,
  ): Promise<PublicTable[]> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const existing = await this.store.listTables(stored.id);
    const labels = resolveTableLabels(input, existing.length);
    const created: PublicTable[] = [];
    for (const [index, label] of labels.entries()) {
      const row = await this.store.insertTable({
        eventId: stored.id,
        label,
        sortOrder: existing.length + index,
      });
      created.push(toPublicTable(row, []));
    }
    return created;
  }

  async setTableStatus(
    joinCode: string,
    hostToken: string,
    tableId: string,
    status: 'free' | 'disabled',
  ): Promise<PublicTable> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const table = await this.store.findTableById(tableId);
    if (!table || table.eventId !== stored.id) {
      throw new TableNotFoundError();
    }
    if (table.status === PhysicalTableStatus.Occupied) {
      throw new InvalidParticipantTransitionError(
        'An occupied table cannot be changed until the pod is finished.',
      );
    }
    const reservations = await this.store.listActiveTableReservations(stored.id);
    if (reservations.some((reservation) => reservation.tableId === table.id)) {
      throw new InvalidParticipantTransitionError(
        'A reserved table cannot be freed or disabled until the claim is released.',
      );
    }
    const next =
      status === 'disabled'
        ? PhysicalTableStatus.Disabled
        : PhysicalTableStatus.Free;
    const updated = await this.store.updateTableStatus(table.id, next);
    return toPublicTable(updated, []);
  }

  async startTable(
    joinCode: string,
    hostToken: string,
    tableId: string,
  ): Promise<PublicTable> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    await this.requireTable(stored.id, tableId);
    const pod = await this.store.findActivePodByTableId(stored.id, tableId);
    if (!pod) {
      throw new PodNotFoundError();
    }
    if (pod.status !== 'formed') {
      throw new InvalidParticipantTransitionError(
        'Only a seated pod that has not started can begin playing.',
      );
    }
    await this.store.startPod(pod.id);
    if (stored.tournamentState && pod.tournamentMatchId) {
      await this.store.updateEvent(stored.id, {
        tournamentState: markTournamentMatchPlaying(
          stored.tournamentState,
          pod.tournamentMatchId,
        ),
      });
    }
    await this.track(stored.id, 'match_confirmed');
    return this.snapshotTable(stored.id, tableId);
  }

  async chooseTracker(
    joinCode: string,
    participantToken: string,
    trackerUsed: boolean,
    expectedGameId?: string,
  ): Promise<PublicParticipant> {
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    if (participant.status !== ParticipantStatus.Playing) {
      return this.present(participant);
    }
    const assignments = await this.store.listAssignments(stored.id);
    const seat = assignments.find(
      (row) => row.participantId === participant.id,
    );
    if (!seat) {
      return this.present(participant);
    }
    if (expectedGameId && expectedGameId !== seat.podId) throw new InvalidEventInputError('This game has changed.');
    // Once any phone opens the tracker the pod used it, even if another phone
    // reports "without tracker" a moment later.
    const measuredUse = seat.trackerUsed === true || trackerUsed;
    await this.store.setPodTrackerUsed(seat.podId, measuredUse);
    await this.track(
      stored.id,
      measuredUse ? 'game_tracker_started' : 'game_tracker_skipped',
    );
    const updatedSeat = { ...seat, trackerUsed: measuredUse };
    return this.present(participant, updatedSeat);
  }

  async completeChallenge(
    joinCode: string,
    participantToken: string,
    input: {
      challengeId: string;
      expectedGameId?: string;
      operationId?: string;
      targetParticipantId: string;
      source: 'automatic' | 'confirmation' | 'manual';
      confirmed?: boolean;
    },
  ): Promise<{
    completion: PublicChallengeCompletion;
    created: boolean;
  }> {
    const stored = await this.requireByJoinCode(joinCode);
    const pack = await this.resolvePack(stored);
    const reporter = await this.requireParticipant(stored.id, participantToken);
    const challenge = challengeInPack(pack, input.challengeId);
    if (!challenge || challenge.detectionMode !== input.source) {
      throw new InvalidEventInputError('That challenge claim is not valid.');
    }
    if (challenge.detectionMode === 'confirmation' && input.confirmed !== true) {
      throw new InvalidEventInputError(
        'This challenge needs confirmation from the table.',
      );
    }
    const [assignments, target, games] = await Promise.all([
      this.store.listAssignments(stored.id),
      this.store.findParticipantById(input.targetParticipantId),
      this.store.listCompletedGames(stored.id),
    ]);
    const reporterSeat = assignments.find(
      (row) => row.participantId === reporter.id,
    );
    const targetSeat = assignments.find(
      (row) => row.participantId === input.targetParticipantId,
    );
    const activePodId =
      reporterSeat &&
      targetSeat &&
      reporterSeat.podId === targetSeat.podId
        ? reporterSeat.podId
        : undefined;
    const finishedPodId = latestSharedGame(
      games,
      reporter.id,
      input.targetParticipantId,
    )?.id;
    const podId = input.expectedGameId
      ? activePodId === input.expectedGameId ? activePodId : games.find(game =>
          game.id === input.expectedGameId && game.memberIds.includes(reporter.id) &&
          game.memberIds.includes(input.targetParticipantId))?.id
      : activePodId ?? finishedPodId;
    if (input.operationId !== undefined && (typeof input.operationId !== 'string' ||
        !/^[a-f0-9-]{36}$/i.test(input.operationId))) throw new InvalidEventInputError('Invalid challenge operation.');
    if (
      !podId ||
      !target ||
      target.eventId !== stored.id ||
      target.isBot
    ) {
      throw new InvalidEventInputError(
        'Challenges can only be awarded to a player in this pod.',
      );
    }
    const scopeKey =
      challenge.repeatRule === 'once-per-event'
        ? 'event'
        : challenge.repeatRule === 'once-per-game'
          ? podId
          : `${podId}:${input.operationId ?? randomUUID()}`;
    const result = await this.store.insertChallengeCompletion({
      eventId: stored.id,
      participantId: target.id,
      podId,
      challengeId: challenge.id,
      scopeKey,
      points: challenge.points,
    });
    if (result.created) {
      await this.track(stored.id, 'challenge_completed');
    }
    return result;
  }

  async reportGameResult(
    joinCode: string,
    participantToken: string,
    input: { winnerParticipantId: string; durationSeconds?: number; expectedGameId?: string },
  ): Promise<PublicParticipant> {
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    if (participant.status !== ParticipantStatus.Playing) {
      return this.present(participant);
    }
    const assignments = await this.store.listAssignments(stored.id);
    const seat = assignments.find(
      (row) => row.participantId === participant.id,
    );
    if (!seat) {
      return this.present(participant);
    }
    const pod = await this.store.findActivePodByTableId(
      stored.id,
      seat.tableId,
    );
    if (!pod) {
      return this.present(participant);
    }
    if (input.expectedGameId && pod.id !== input.expectedGameId) throw new InvalidEventInputError('This game has changed.');
    if (!pod.memberIds.includes(input.winnerParticipantId)) {
      throw new InvalidEventInputError(
        'The winner must be a player in this pod.',
      );
    }
    const durationSeconds =
      input.durationSeconds === undefined
        ? undefined
        : Math.max(0, Math.min(24 * 60 * 60, Math.round(input.durationSeconds)));
    const seatDecks = new Map(
      assignments
        .filter((a) => a.podId === pod.id)
        .map((a) => [
          a.participantId,
          {
            deckName: a.deckName,
            poolId: a.poolId,
            commanders: a.commanders,
          },
        ]),
    );
    if (pod.tournamentMatchId) {
      const tournamentState = this.requireTournament(stored);
      const match = tournamentState.rounds
        .flatMap((round) => round.matches)
        .find((candidate) => candidate.id === pod.tournamentMatchId);
      const winsNeeded = Math.ceil((match?.bestOf ?? 1) / 2);
      const seriesComplete =
        (match?.seriesWins?.[input.winnerParticipantId] ?? 0) + 1 >=
        winsNeeded;
      await this.store.completePod(pod.id, {
        winnerParticipantId: input.winnerParticipantId,
        durationSeconds,
        requeue: !seriesComplete,
      });
      await recordPodCompletionToHistory(this.store, {
        event: stored,
        podId: pod.id,
        memberIds: pod.memberIds,
        poolId: pod.poolId,
        winnerParticipantId: input.winnerParticipantId,
        durationSeconds,
        startedAt: pod.playingStartedAt ?? pod.createdAt ?? null,
        endedAt: this.now(),
        seatDecks,
      });
      const recorded = recordTournamentGame(
        tournamentState,
        pod.tournamentMatchId,
        input.winnerParticipantId,
        this.now().toISOString(),
      );
      await this.store.updateEvent(stored.id, {
        tournamentState: recorded.state,
      });
      await this.scheduleTournamentMatches(stored.id, recorded.state);
    } else {
      try {
        await this.store.completePod(pod.id, {
          winnerParticipantId: input.winnerParticipantId,
          durationSeconds,
          requeue: true,
        });
        await recordPodCompletionToHistory(this.store, {
          event: stored,
          podId: pod.id,
          memberIds: pod.memberIds,
          poolId: pod.poolId,
          winnerParticipantId: input.winnerParticipantId,
          durationSeconds,
          startedAt: pod.playingStartedAt ?? pod.createdAt ?? null,
          endedAt: this.now(),
          seatDecks,
        });
      } catch (error) {
        if (!(error instanceof PodNotFoundError)) {
          throw error;
        }
      }
    }
    await this.track(stored.id, 'game_finished');
    if (!pod.tournamentMatchId) {
      await this.track(stored.id, 'requeued');
    }
    const updated = await this.store.findParticipantById(participant.id);
    if (!updated) {
      throw new InvalidParticipantSessionError();
    }
    const updatedSeat = pod.tournamentMatchId
      ? (await this.store.listAssignments(stored.id)).find(row => row.participantId === updated.id)
      : undefined;
    return this.present(updated, updatedSeat);
  }

  async finishTable(
    joinCode: string,
    hostToken: string,
    tableId: string,
  ): Promise<PublicTable> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    await this.requireTable(stored.id, tableId);
    const pod = await this.store.findActivePodByTableId(stored.id, tableId);
    if (!pod) {
      throw new PodNotFoundError();
    }
    if (pod.tournamentMatchId) {
      throw new InvalidParticipantTransitionError(
        'Choose a winner for this tournament match instead of finishing it.',
      );
    }
    const assignments = await this.store.listAssignments(stored.id);
    const seatDecks = new Map(
      assignments
        .filter((a) => a.podId === pod.id)
        .map((a) => [
          a.participantId,
          {
            deckName: a.deckName,
            poolId: a.poolId,
            commanders: a.commanders,
          },
        ]),
    );
    await this.store.completePod(pod.id);
    await recordPodCompletionToHistory(this.store, {
      event: stored,
      podId: pod.id,
      memberIds: pod.memberIds,
      poolId: pod.poolId,
      startedAt: pod.playingStartedAt ?? pod.createdAt ?? null,
      endedAt: this.now(),
      seatDecks,
    });
    await this.track(stored.id, 'game_finished');
    await this.track(stored.id, 'requeued');
    return this.snapshotTable(stored.id, tableId);
  }

  async cancelTable(
    joinCode: string,
    hostToken: string,
    tableId: string,
  ): Promise<PublicTable> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    await this.requireTable(stored.id, tableId);
    const pod = await this.store.findActivePodByTableId(stored.id, tableId);
    if (!pod) {
      throw new PodNotFoundError();
    }
    await this.store.cancelPod(pod.id);
    if (stored.tournamentState && pod.tournamentMatchId) {
      const tournamentState = cancelTournamentMatch(
        stored.tournamentState,
        pod.tournamentMatchId,
      );
      await this.store.updateEvent(stored.id, { tournamentState });
      await this.scheduleTournamentMatches(stored.id, tournamentState);
    }
    return this.snapshotTable(stored.id, tableId);
  }

  async updateMatchSettings(
    joinCode: string,
    hostToken: string,
    patch: {
      allowThreePods?: boolean;
      allowFivePods?: boolean;
      preferredPodSize?: number;
      lifetimeHours?: number;
      showReturningPlayerSuggestions?: boolean;
    },
  ): Promise<PublicEvent> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const preferredPodSize =
      patch.preferredPodSize === undefined
        ? stored.preferredPodSize
        : assertPreferredPodSize(stored.gameMode, patch.preferredPodSize);
    const allowThreePods = resolveAllowThreePods(
      stored.gameMode,
      preferredPodSize,
      patch.allowThreePods === undefined
        ? stored.allowThreePods
        : Boolean(patch.allowThreePods),
    );
    const allowFivePods = resolveAllowFivePods(
      stored.gameMode,
      preferredPodSize,
      patch.allowFivePods === undefined
        ? stored.allowFivePods
        : Boolean(patch.allowFivePods),
    );
    const expiresAt =
      patch.lifetimeHours === undefined
        ? stored.expiresAt
        : new Date(
            stored.createdAt.getTime() +
              assertLifetimeHours(patch.lifetimeHours) * 60 * 60 * 1000,
          );
    const updated = await this.store.updateEvent(stored.id, {
      allowThreePods,
      allowFivePods,
      preferredPodSize,
      expiresAt,
      ...(patch.showReturningPlayerSuggestions === undefined
        ? {}
        : {
            showReturningPlayerSuggestions: Boolean(
              patch.showReturningPlayerSuggestions,
            ),
          }),
    });
    return this.presentEvent(updated);
  }

  async cancelEvent(joinCode: string, hostToken: string): Promise<PublicEvent> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    if (stored.status === EventStatus.Closed) {
      return this.presentEvent(stored);
    }

    const [assignments, people, limitedSessions] = await Promise.all([
      this.store.listAssignments(stored.id),
      this.store.listParticipants(stored.id),
      this.store.listLimitedSessions(stored.id),
    ]);
    const cancelledPods = new Set<string>();
    for (const seat of assignments) {
      if (cancelledPods.has(seat.podId)) {
        continue;
      }
      cancelledPods.add(seat.podId);
      try {
        await this.store.cancelPod(seat.podId);
      } catch (error) {
        if (!(error instanceof PodNotFoundError)) {
          throw error;
        }
      }
    }
    for (const session of limitedSessions) {
      if (session.status !== 'COMPLETED' && session.status !== 'CANCELLED') {
        await this.store.finishLimitedSession(
          session.id,
          'CANCELLED',
          this.now(),
        );
      }
    }
    for (const person of people) {
      if (person.status === ParticipantStatus.Left) {
        continue;
      }
      await this.store.updateParticipant(person.id, {
        status: ParticipantStatus.Left,
        readyAt: null,
      });
    }

    let tournamentState = stored.tournamentState
      ? normalizeTournamentState(stored.tournamentState)
      : null;
    if (tournamentState && tournamentState.phase !== 'completed') {
      tournamentState = {
        ...tournamentState,
        phase: 'completed',
        completedAt: this.now().toISOString(),
      };
    }

    const updated = await this.store.updateEvent(stored.id, {
      status: EventStatus.Closed,
      expiresAt: this.now(),
      tournamentState,
    });
    return this.presentEvent(updated);
  }

  async saveChallengePack(
    joinCode: string,
    hostToken: string,
    input: { mode: 'copy-official' | 'from-scratch' | 'save'; pack?: unknown },
  ): Promise<PublicEvent> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const packId = privatePackId(stored.id);
    let pack: ChallengePack;
    if (input.mode === 'copy-official') {
      pack = cloneOfficialPack(packId);
    } else if (input.mode === 'from-scratch') {
      pack = emptyPrivatePack(packId);
    } else {
      let parsed: ChallengePack;
      try {
        parsed = parseChallengePack(input.pack);
      } catch (error) {
        throw new InvalidEventInputError(
          error instanceof Error ? error.message : 'That pack cannot be saved.',
        );
      }
      const nextId =
        parsed.id === OFFICIAL_COMMANDER_CHALLENGES.id ? packId : parsed.id;
      const nextVersion =
        stored.challengePackId === nextId
          ? stored.challengePackVersion + 1
          : 1;
      pack = {
        ...parsed,
        id: nextId,
        version: nextVersion,
        visibility: 'private',
      };
    }
    await this.store.insertChallengePackVersion(stored.id, pack);
    const updated = await this.store.updateEvent(stored.id, {
      challengePackId: pack.id,
      challengePackVersion: pack.version,
    });
    return this.presentEvent(updated);
  }

  async getMetrics(
    joinCode: string,
    hostToken: string,
  ): Promise<EventMetrics> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const [people, tables, games, completions, sessions, resultAudits] =
      await Promise.all([
      this.store.listParticipants(stored.id),
      this.store.listTables(stored.id),
      this.store.listCompletedGames(stored.id),
      this.store.listChallengeCompletions(stored.id),
      this.store.listLimitedSessions(stored.id),
      this.store.listLimitedResultAudits(stored.id),
    ]);
    const queueWaits = sessions.flatMap((session) =>
      session.participants.flatMap((participant) =>
        participant.assignedAt
          ? [
              Math.max(
                0,
                Math.round(
                  (participant.assignedAt.getTime() -
                    participant.joinedAt.getTime()) /
                    1000,
                ),
              ),
            ]
          : [],
      ),
    );
    const formationDurations = sessions.flatMap((session) =>
      session.startedAt
        ? [
            Math.max(
              0,
              Math.round(
                (session.startedAt.getTime() - session.createdAt.getTime()) /
                  1000,
              ),
            ),
          ]
        : [],
    );
    const roundDurations = sessions.flatMap((session) =>
      session.rounds.flatMap((round) =>
        round.startedAt && round.completedAt
          ? [
              Math.max(
                0,
                Math.round(
                  (round.completedAt.getTime() - round.startedAt.getTime()) /
                    1000,
                ),
              ),
            ]
          : [],
      ),
    );
    return computeEventMetrics({
      participants: people,
      tables,
      games,
      challengeCompletions: completions,
      limited: {
        sessions: sessions.length,
        completedSessions: sessions.filter(
          (session) => session.status === 'COMPLETED',
        ).length,
        cancelledSessions: sessions.filter(
          (session) => session.status === 'CANCELLED',
        ).length,
        droppedParticipants: sessions.reduce(
          (count, session) =>
            count +
            session.participants.filter(
              (participant) => participant.status === 'DROPPED',
            ).length,
          0,
        ),
        undersizedLaunches: sessions.filter(
          (session) =>
            session.allowUndersizedLaunch &&
            session.preferredCohortSize !== null &&
            session.participants.length < session.preferredCohortSize,
        ).length,
        resultCorrections: resultAudits.filter(
          (audit) => audit.previousOutcome !== null,
        ).length,
        averageCohortSize:
          sessions.length === 0
            ? null
            : sessions.reduce(
                (sum, session) => sum + session.participants.length,
                0,
              ) / sessions.length,
        queueWaitSeconds: summarizeLimitedMetric(queueWaits),
        formationSeconds: averageLimitedMetric(formationDurations),
        roundDurationSeconds: averageLimitedMetric(roundDurations),
      },
    });
  }

  async rateLastPod(
    joinCode: string,
    participantToken: string,
    rating: PodRating,
    expectedGameId?: string,
  ): Promise<{ rating: PodRating; alreadyRecorded: boolean }> {
    const stored = await this.requireByJoinCode(joinCode);
    const participant = await this.requireParticipant(
      stored.id,
      participantToken,
    );
    const games = await this.store.listCompletedGames(stored.id);
    const latest = games.find((game) =>
      game.memberIds.includes(participant.id) && (!expectedGameId || game.id === expectedGameId),
    );
    if (!latest) {
      throw new PodNotFoundError();
    }
    if (latest.rating != null) {
      return { rating: clampRating(latest.rating), alreadyRecorded: true };
    }
    await this.store.setPodRating(latest.id, rating);
    await this.track(stored.id, 'pod_rated');
    return { rating, alreadyRecorded: false };
  }

  async matchNow(joinCode: string, hostToken: string): Promise<MatchResult> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    assertRollingMatchAllowed(stored);
    if (stored.tournamentState) {
      if (stored.tournamentState.phase === 'registration') {
        throw new InvalidParticipantTransitionError(
          'Start the tournament before scheduling its matches.',
        );
      }
      const pods = await this.scheduleTournamentMatches(
        stored.id,
        stored.tournamentState,
      );
      return { pods, botsAdded: 0 };
    }
    const pods = await this.runMatch(stored.id);
    return { pods, botsAdded: 0 };
  }

  async generateRound(
    joinCode: string,
    hostToken: string,
    expectedVersion?: number,
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const state = requireRoundState(stored);
    const [people, tables, reservations] = await Promise.all([
      this.store.listParticipants(stored.id),
      this.store.listTables(stored.id),
      this.store.listActiveTableReservations(stored.id),
    ]);
    const next = generateNextRound({
      state,
      people,
      tables,
      reservations,
      seedKey: stored.id,
      now: this.now().toISOString(),
      expectedVersion,
    });
    await this.store.updateEvent(stored.id, { roundState: next });
    await this.track(stored.id, 'round_generated');
    return this.getSnapshot(joinCode);
  }

  async publishRound(
    joinCode: string,
    hostToken: string,
    expectedVersion: number,
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const next = publishCurrentRound(requireRoundState(stored), expectedVersion);
    const published = currentEventRound(next);
    if (!published) {
      throw new InvalidEventInputError('Generate a round first.');
    }
    const claimed: Array<{ tableId: string; ownerId: string }> = [];
    try {
      for (const assignment of published.assignments) {
        if (!assignment.tableId || assignment.isBye) continue;
        const ownerId = roundAssignmentOwnerId(published.id, assignment.id);
        await this.store.claimTable({
          eventId: stored.id,
          tableId: assignment.tableId,
          ownerType: 'ROUND_ASSIGNMENT',
          ownerId,
          purpose: 'ROUND',
        });
        claimed.push({ tableId: assignment.tableId, ownerId });
      }
      await this.store.updateEvent(stored.id, { roundState: next });
    } catch (error) {
      for (const claim of claimed) {
        await this.store.releaseTableIfOwned({
          tableId: claim.tableId,
          ownerType: 'ROUND_ASSIGNMENT',
          ownerId: claim.ownerId,
        });
      }
      throw error;
    }
    await this.track(stored.id, 'round_published');
    return this.getSnapshot(joinCode);
  }

  async startRound(
    joinCode: string,
    hostToken: string,
    expectedVersion: number,
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const next = startCurrentRound(
      requireRoundState(stored),
      expectedVersion,
      this.now().toISOString(),
    );
    await this.store.updateEvent(stored.id, { roundState: next });
    await this.track(stored.id, 'round_started');
    return this.getSnapshot(joinCode);
  }

  async completeRound(
    joinCode: string,
    hostToken: string,
    expectedVersion: number,
    options?: { force?: boolean; forceReason?: string },
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const prior = requireRoundState(stored);
    const priorRound = currentEventRound(prior);
    const next = completeCurrentRound(
      prior,
      expectedVersion,
      this.now().toISOString(),
      options,
    );
    await this.store.updateEvent(stored.id, { roundState: next });
    const completedRound = next.rounds.find(
      (r) => r.number === priorRound?.number,
    );
    if (completedRound) {
      for (const assignment of completedRound.assignments) {
        if (assignment.isBye) continue;
        await recordRoundAssignmentToHistory(this.store, {
          event: stored,
          roundNumber: completedRound.number,
          assignmentId: assignment.id,
          activityKind: completedRound.activityKind,
          participantIds: assignment.participantIds,
          outcome: assignment.outcome,
          startedAt: completedRound.startedAt,
          endedAt: this.now(),
        });
      }
    }
    if (priorRound) {
      await this.store.releaseRoundAssignmentClaims(stored.id, priorRound.id);
    }
    await this.track(stored.id, 'round_completed');
    return this.getSnapshot(joinCode);
  }

  async repairRound(
    joinCode: string,
    hostToken: string,
    input: { expectedVersion: number; unlockedAssignmentIds: string[] },
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const [people, tables, reservations] = await Promise.all([
      this.store.listParticipants(stored.id),
      this.store.listTables(stored.id),
      this.store.listActiveTableReservations(stored.id),
    ]);
    const prior = requireRoundState(stored);
    const priorRound = currentEventRound(prior);
    const next = repairCurrentRound({
      state: prior,
      expectedVersion: input.expectedVersion,
      unlockedAssignmentIds: input.unlockedAssignmentIds,
      people,
      tables,
      reservations,
      seedKey: stored.id,
    });
    const repaired = currentEventRound(next);
    if (priorRound?.status === 'PUBLISHED' && repaired) {
      await this.syncPublishedRoundClaims(
        stored.id,
        priorRound,
        repaired,
        input.unlockedAssignmentIds,
      );
    }
    await this.store.updateEvent(stored.id, { roundState: next });
    await this.track(stored.id, 'round_repaired');
    return this.getSnapshot(joinCode);
  }

  async previewRepairRound(
    joinCode: string,
    hostToken: string,
    input: { expectedVersion: number; unlockedAssignmentIds: string[] },
  ) {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const [people, tables, reservations] = await Promise.all([
      this.store.listParticipants(stored.id),
      this.store.listTables(stored.id),
      this.store.listActiveTableReservations(stored.id),
    ]);
    return previewRepairRound({
      state: requireRoundState(stored),
      expectedVersion: input.expectedVersion,
      unlockedAssignmentIds: input.unlockedAssignmentIds,
      people,
      tables,
      reservations,
      seedKey: stored.id,
    });
  }

  async resolveRoundStaleBasis(
    joinCode: string,
    hostToken: string,
    input: {
      expectedVersion: number;
      decision: 'keep' | 'regenerate';
    },
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const [people, tables, reservations] = await Promise.all([
      this.store.listParticipants(stored.id),
      this.store.listTables(stored.id),
      this.store.listActiveTableReservations(stored.id),
    ]);
    const prior = requireRoundState(stored);
    const priorRound = currentEventRound(prior);
    const next = resolveStalePairingBasis({
      state: prior,
      expectedVersion: input.expectedVersion,
      decision: input.decision,
      people,
      tables,
      reservations,
      seedKey: stored.id,
      now: this.now().toISOString(),
    });
    if (
      input.decision === 'regenerate' &&
      priorRound?.status === 'PUBLISHED'
    ) {
      await this.store.releaseRoundAssignmentClaims(stored.id, priorRound.id);
    }
    await this.store.updateEvent(stored.id, { roundState: next });
    await this.track(stored.id, 'round_stale_basis_resolved');
    return this.getSnapshot(joinCode);
  }

  async swapRoundPlayers(
    joinCode: string,
    hostToken: string,
    input: {
      expectedVersion: number;
      leftAssignmentId: string;
      leftParticipantId: string;
      rightAssignmentId: string;
      rightParticipantId: string;
    },
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const prior = requireRoundState(stored);
    const priorRound = currentEventRound(prior);
    const next = swapCurrentRoundPlayers({
      state: prior,
      ...input,
    });
    const swapped = currentEventRound(next);
    if (priorRound?.status === 'PUBLISHED' && swapped) {
      await this.syncPublishedRoundClaims(
        stored.id,
        priorRound,
        swapped,
        [input.leftAssignmentId, input.rightAssignmentId],
      );
    }
    await this.store.updateEvent(stored.id, { roundState: next });
    await this.track(stored.id, 'round_players_swapped');
    return this.getSnapshot(joinCode);
  }

  async reportRoundResult(
    joinCode: string,
    actorToken: string,
    input: {
      expectedVersion: number;
      assignmentId: string;
      outcome?: DuelMatchOutcome;
      playerAGameWins?: number;
      playerBGameWins?: number;
    },
  ): Promise<EventSnapshot> {
    const stored = await this.requireByJoinCode(joinCode);
    requireRoundState(stored);
    let actor: 'host' | 'participant' = 'participant';
    try {
      await this.requireHostToken(joinCode, actorToken);
      actor = 'host';
    } catch {
      await this.requireParticipant(stored.id, actorToken);
    }
    const next = reportAssignmentResult({
      state: requireRoundState(stored),
      expectedVersion: input.expectedVersion,
      assignmentId: input.assignmentId,
      outcome: input.outcome,
      playerAGameWins: input.playerAGameWins,
      playerBGameWins: input.playerBGameWins,
      actor,
    });
    await this.store.updateEvent(stored.id, { roundState: next });
    const current = currentEventRound(next);
    const updatedAssignment = current?.assignments.find(
      (a) => a.id === input.assignmentId,
    );
    if (
      current &&
      updatedAssignment &&
      updatedAssignment.status === 'COMPLETED' &&
      !updatedAssignment.isBye
    ) {
      await recordRoundAssignmentToHistory(this.store, {
        event: stored,
        roundNumber: current.number,
        assignmentId: updatedAssignment.id,
        activityKind: current.activityKind,
        participantIds: updatedAssignment.participantIds,
        outcome: updatedAssignment.outcome,
        startedAt: current.startedAt,
        endedAt: this.now(),
      });
    }
    await this.track(stored.id, 'round_result_reported');
    return this.getSnapshot(joinCode);
  }

  async correctPriorRoundResult(
    joinCode: string,
    hostToken: string,
    input: {
      expectedVersion: number;
      roundNumber: number;
      assignmentId: string;
      outcome?: DuelMatchOutcome;
      playerAGameWins?: number;
      playerBGameWins?: number;
      reason?: string;
    },
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const next = correctPriorAssignmentResult({
      state: requireRoundState(stored),
      ...input,
    });
    await this.store.updateEvent(stored.id, { roundState: next });
    const targetRound = next.rounds.find(
      (r) => r.number === input.roundNumber,
    );
    const correctedAssignment = targetRound?.assignments.find(
      (a) => a.id === input.assignmentId,
    );
    if (
      targetRound &&
      correctedAssignment &&
      !correctedAssignment.isBye
    ) {
      await recordRoundAssignmentToHistory(this.store, {
        event: stored,
        roundNumber: targetRound.number,
        assignmentId: correctedAssignment.id,
        activityKind: targetRound.activityKind,
        participantIds: correctedAssignment.participantIds,
        outcome: correctedAssignment.outcome,
        startedAt: targetRound.startedAt,
        endedAt: this.now(),
      });
    }
    await this.track(stored.id, 'round_result_corrected');
    return this.getSnapshot(joinCode);
  }

  async dropRoundParticipant(
    joinCode: string,
    hostToken: string,
    participantId: string,
    expectedVersion?: number,
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const next = dropRoundParticipantMeta(
      requireRoundState(stored),
      participantId,
      this.now().toISOString(),
      expectedVersion,
    );
    await this.store.updateEvent(stored.id, { roundState: next });
    await this.track(stored.id, 'round_participant_dropped');
    return this.getSnapshot(joinCode);
  }

  async markMissingRoundParticipant(
    joinCode: string,
    hostToken: string,
    participantId: string,
    expectedVersion: number,
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const next = markMissingRoundParticipantMeta(
      requireRoundState(stored),
      participantId,
      this.now().toISOString(),
      expectedVersion,
    );
    await this.store.updateEvent(stored.id, { roundState: next });
    await this.track(stored.id, 'round_participant_marked_missing');
    return this.getSnapshot(joinCode);
  }

  async lateRegisterRoundParticipant(
    joinCode: string,
    hostToken: string,
    participantId: string,
    expectedVersion?: number,
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const person = await this.store.findParticipantById(participantId);
    if (!person || person.eventId !== stored.id) {
      throw new ParticipantNotFoundError();
    }
    const synced = syncRoundParticipants(
      requireRoundState(stored),
      await this.store.listParticipants(stored.id),
    );
    const next = lateRegisterRoundParticipantMeta(
      synced,
      participantId,
      this.now().toISOString(),
      expectedVersion,
    );
    await this.store.updateEvent(stored.id, { roundState: next });
    await this.track(stored.id, 'round_late_registered');
    return this.getSnapshot(joinCode);
  }

  async setParticipantTableLock(
    joinCode: string,
    hostToken: string,
    input: {
      expectedVersion: number;
      participantId: string;
      tablePreference: TablePreferenceKind;
      tableId?: string;
    },
  ): Promise<EventSnapshot> {
    const stored = await this.requireHostToken(joinCode, hostToken);
    const person = await this.store.findParticipantById(input.participantId);
    if (!person || person.eventId !== stored.id) {
      throw new ParticipantNotFoundError();
    }
    if (
      input.tablePreference !== 'none' &&
      input.tablePreference !== 'preferred' &&
      input.tablePreference !== 'locked'
    ) {
      throw new InvalidEventInputError('Choose a valid table preference.');
    }
    let tableId: string | null = null;
    if (input.tablePreference !== 'none') {
      if (!input.tableId) {
        throw new InvalidEventInputError('Choose a table for this preference.');
      }
      await this.requireTable(stored.id, input.tableId);
      tableId = input.tableId;
    }
    await this.store.updateParticipant(person.id, {
      status: person.status,
      readyAt: person.readyAt,
      tablePreference: input.tablePreference,
      lockedTableId: input.tablePreference === 'locked' ? tableId : null,
      preferredTableId: input.tablePreference === 'preferred' ? tableId : null,
    });
    const people = await this.store.listParticipants(stored.id);
    const synced = syncRoundParticipants(requireRoundState(stored), people);
    const next = setRoundParticipantTableLock({
      state: synced,
      expectedVersion: input.expectedVersion,
      participantId: input.participantId,
      tablePreference: input.tablePreference,
      lockedTableId: input.tablePreference === 'locked' ? tableId : null,
      preferredTableId: input.tablePreference === 'preferred' ? tableId : null,
    });
    await this.store.updateEvent(stored.id, { roundState: next });
    await this.track(stored.id, 'round_table_lock_set');
    return this.getSnapshot(joinCode);
  }

  private async syncPublishedRoundClaims(
    eventId: string,
    before: {
      id: string;
      assignments: Array<{ id: string; tableId?: string; isBye?: boolean }>;
    },
    after: {
      id: string;
      assignments: Array<{ id: string; tableId?: string; isBye?: boolean }>;
    },
    unlockedAssignmentIds: string[],
  ): Promise<void> {
    const unlocked = new Set(unlockedAssignmentIds);
    const beforeById = new Map(
      before.assignments.map((assignment) => [assignment.id, assignment]),
    );
    const claimed: Array<{ tableId: string; ownerId: string }> = [];
    try {
      for (const assignment of after.assignments) {
        if (!unlocked.has(assignment.id)) continue;
        const prior = beforeById.get(assignment.id);
        const priorOwnerId = roundAssignmentOwnerId(before.id, assignment.id);
        if (prior?.tableId) {
          await this.store.releaseTableIfOwned({
            tableId: prior.tableId,
            ownerType: 'ROUND_ASSIGNMENT',
            ownerId: priorOwnerId,
          });
        }
        if (!assignment.tableId || assignment.isBye) continue;
        const ownerId = roundAssignmentOwnerId(after.id, assignment.id);
        await this.store.claimTable({
          eventId,
          tableId: assignment.tableId,
          ownerType: 'ROUND_ASSIGNMENT',
          ownerId,
          purpose: 'ROUND',
        });
        claimed.push({ tableId: assignment.tableId, ownerId });
      }
    } catch (error) {
      for (const claim of claimed) {
        await this.store.releaseTableIfOwned({
          tableId: claim.tableId,
          ownerType: 'ROUND_ASSIGNMENT',
          ownerId: claim.ownerId,
        });
      }
      throw error;
    }
  }

  async fillTablesWithBots(
    joinCode: string,
    hostToken: string,
  ): Promise<MatchResult> {
    if (!this.options.isDev) {
      throw new DevToolsDisabledError();
    }
    const stored = await this.requireHostToken(joinCode, hostToken);
    const [tables, people] = await Promise.all([
      this.store.listTables(stored.id),
      this.store.listParticipants(stored.id),
    ]);
    const freeTables = tables.filter(
      (table) => table.status === PhysicalTableStatus.Free,
    );
    if (freeTables.length === 0) {
      throw new InvalidEventInputError(
        'Add free tables before filling them with bots.',
      );
    }

    const readyCount = people.filter(
      (row) =>
        row.status === ParticipantStatus.Ready && !row.limitedQueueMode,
    ).length;
    const matchOptions = eventMatchOptions(stored);
    const tournamentMatchSize = stored.tournamentState?.podSize;
    const seatsNeeded =
      freeTables.length *
      (tournamentMatchSize ?? matchOptions.preferredSize ?? 4);
    const botsToAdd =
      stored.tournamentState?.phase === 'in-progress'
        ? 0
        : Math.max(0, seatsNeeded - readyCount);
    const taken = new Set(
      people.map((row) => row.displayName.toLowerCase()),
    );

    const readyHumans = people.filter(
      (row) =>
        row.status === ParticipantStatus.Ready &&
        !row.isBot &&
        !row.limitedQueueMode,
    );
    const decks = await this.store.listDecks(stored.id);
    const botPoolId = majorityPreferredPool(
      decks,
      new Set(readyHumans.map((row) => row.id)),
    );

    for (let index = 0; index < botsToAdd; index += 1) {
      const bot = await this.store.insertParticipant({
        eventId: stored.id,
        displayName: nextBotName(taken),
        isBot: true,
        status: ParticipantStatus.Ready,
        readyAt: new Date(),
      });
      if (botPoolId) {
        await this.store.replaceDecks(bot.id, [
          {
            participantId: bot.id,
            name: null,
            poolId: botPoolId,
            preference: 'preferred',
            commanders: [],
          },
        ]);
      }
    }

    if (stored.tournamentState?.phase === 'registration') {
      return { pods: [], botsAdded: botsToAdd };
    }
    if (stored.tournamentState) {
      const pods = await this.scheduleTournamentMatches(
        stored.id,
        stored.tournamentState,
      );
      return { pods, botsAdded: botsToAdd };
    }

    const pods = await this.runMatch(stored.id);
    return { pods, botsAdded: botsToAdd };
  }

  private async limitedQueue(
    eventId: string,
    mode: LimitedMode,
  ): Promise<StoredParticipant[]> {
    return (await this.store.listParticipants(eventId))
      .filter((participant) => participant.limitedQueueMode === mode)
      .sort(compareLimitedQueueOrder);
  }

  private async createLimitedSessionFromQueue(
    event: StoredEvent,
    config: LimitedEventModeConfig,
    options: {
      participantCount?: number;
      allowUndersizedLaunch?: boolean;
      label?: string;
      draftTableIds?: string[];
      automatic: boolean;
      readyOnly?: boolean;
      leaveSeatsOpen?: boolean;
    },
  ): Promise<StoredLimitedSession> {
    const queue = await this.limitedQueue(event.id, config.mode);
    const target =
      options.participantCount ??
      config.preferredCohortSize ??
      config.minCohortSize;
    const pool = options.readyOnly
      ? queue.filter((person) => person.status === ParticipantStatus.Ready)
      : queue;
    if (!Number.isInteger(target) || target < 1 || pool.length < target) {
      throw new InvalidParticipantTransitionError(
        options.readyOnly
          ? `${pool.length} of ${target} players are ready. Assign tables once everyone you need has tapped Ready.`
          : `The ${config.mode} queue does not have ${target} waiting players.`,
      );
    }
    const allowUndersizedLaunch =
      !options.automatic &&
      options.allowUndersizedLaunch === true &&
      config.allowUndersizedLaunch;
    try {
      validateLimitedCohortSize(config.mode, target, {
        allowUndersizedLaunch,
        preferredCohortSize: config.preferredCohortSize,
        minCohortSize: config.minCohortSize,
        maxCohortSize: config.maxCohortSize,
      });
    } catch (error) {
      throw new InvalidEventInputError(
        error instanceof Error ? error.message : 'Invalid Limited cohort.',
      );
    }
    const selected = pool.slice(0, target);
    const seats =
      options.leaveSeatsOpen || config.mode === 'SEALED'
        ? new Map<string, number>()
        : new Map(
            deterministicDraftSeats(selected.map((person) => person.id)).map(
              (seat) => [seat.participantId, seat.seat],
            ),
          );
    const totalRounds =
      config.totalRounds === 'AUTO'
        ? plannedLimitedRounds(config.mode, selected.length)
        : config.totalRounds;
    const sequence = (await this.store.listLimitedSessions(event.id)).filter(
      (session) => session.mode === config.mode,
    ).length + 1;
    const session = await this.store.createLimitedSession({
      eventId: event.id,
      mode: config.mode,
      label: options.label?.trim() || `${limitedModeLabel(config.mode)} ${sequence}`,
      matchStructure: config.matchStructure,
      pairingPolicy: config.mode === 'PICK_TWO_DRAFT' && selected.length !== 4 ? 'SWISS' : limitedModeConfig(config.mode).pairingPolicy,
      preferredCohortSize: config.preferredCohortSize,
      minCohortSize: config.minCohortSize,
      maxCohortSize: config.maxCohortSize,
      allowUndersizedLaunch,
      totalRounds,
      participants: selected.map((person) => ({
        participantId: person.id,
        draftSeat: seats.get(person.id),
        queuedAt: person.limitedQueuedAt ?? undefined,
      })),
      draftTableIds: options.draftTableIds,
      createdAt: this.now(),
    });
    await this.track(event.id, 'limited_session_created');
    if (allowUndersizedLaunch) {
      await this.track(event.id, 'limited_host_override');
    }
    return session;
  }

  private async requireLimitedSession(
    eventId: string,
    sessionId: string,
  ): Promise<StoredLimitedSession> {
    const session = await this.store.findLimitedSessionById(sessionId);
    if (!session || session.eventId !== eventId) {
      throw new LimitedSessionNotFoundError();
    }
    return session;
  }

  private async progressLimitedRound(
    eventId: string,
    sessionId: string,
  ): Promise<PublicLimitedSession> {
    let session = await this.requireLimitedSession(eventId, sessionId);
    const round = session.rounds.find(
      (candidate) => candidate.number === session.currentRound,
    );
    if (
      !round ||
      round.matches.some((match) => match.status !== 'COMPLETED')
    ) {
      return toPublicLimitedSession(session);
    }
    if (round.status !== 'COMPLETED') {
      await this.store.updateLimitedRound(round.id, {
        status: 'COMPLETED',
        completedAt: this.now(),
      });
    }
    if (round.number >= session.totalRounds) {
      session = await this.store.finishLimitedSession(
        session.id,
        'COMPLETED',
        this.now(),
      );
      await this.track(eventId, 'limited_session_completed');
    } else {
      session = await this.store.updateLimitedSessionPhase(session.id, {
        status: 'BETWEEN_ROUNDS',
        timer: null,
      });
      await this.track(eventId, 'limited_phase_changed');
      const event = await this.store.findEventById(eventId);
      if (event) {
        try {
          return await this.beginLimitedRound(
            event,
            await this.requireLimitedSession(eventId, session.id),
          );
        } catch (error) {
          if (!(error instanceof InvalidParticipantTransitionError)) {
            throw error;
          }
        }
      }
    }
    return toPublicLimitedSession(
      await this.requireLimitedSession(eventId, session.id),
    );
  }

  private async scheduleTournamentMatches(
    eventId: string,
    initialState: TournamentState,
  ): Promise<PublicPod[]> {
    if (initialState.phase !== 'in-progress') {
      return [];
    }
    const [tables, decks, event] = await Promise.all([
      this.store.listTables(eventId),
      this.store.listDecks(eventId),
      this.store.findEventById(eventId),
    ]);
    if (!event) {
      throw new EventNotFoundError();
    }
    const pending =
      currentTournamentRound(initialState)?.matches.filter(
        (match) => match.status === 'pending',
      ) ?? [];
    const freeTables = tables.filter(
      (table) => table.status === PhysicalTableStatus.Free,
    );
    const byParticipant = decksMap(decks);
    let tournamentState = initialState;
    const created: PublicPod[] = [];

    for (const match of pending) {
      const index = freeTables.findIndex(table => !table.area || table.area.seats >= match.participantIds.length);
      if (index < 0) continue;
      const table = freeTables.splice(index, 1)[0]!;
      const treacheryRoles =
        event.gameMode === 'treachery'
          ? assignTreacheryRoles(match.participantIds)
          : undefined;
      const treacheryIdentities = treacheryRoles
        ? assignTreacheryIdentities(treacheryRoles)
        : undefined;
      const pod = await this.store.createPod({
        eventId,
        tableId: table.id,
        poolId: 'tournament',
        tournamentMatchId: match.id,
        seats: match.participantIds.map((participantId) => {
          const options = byParticipant.get(participantId) ?? [];
          const deck =
            options.find((candidate) => candidate.preference === 'preferred') ??
            options[0];
          return {
            participantId,
            deckId: deck?.id ?? '',
            assignedPoolId: deck?.poolId ?? 'open',
            treacheryRole: treacheryRoles?.get(participantId),
            treacheryIdentityId: treacheryIdentities?.get(participantId),
          };
        }),
      });
      tournamentState = markTournamentMatchFormed(
        tournamentState,
        match.id,
        pod.id,
        table.id,
      );
      const continuing = Object.values(match.seriesWins ?? {}).some(wins => wins > 0);
      if (continuing) {
        await this.store.startPod(pod.id);
        tournamentState = markTournamentMatchPlaying(tournamentState, match.id);
      }
      await this.store.updateEvent(eventId, { tournamentState });
      created.push({
        id: pod.id,
        tableLabel: pod.tableLabel,
        playerNames: pod.playerNames,
        status: continuing ? 'playing' : pod.status,
        poolId: pod.poolId,
      });
    }
    if (created.length > 0) {
      await this.track(eventId, 'match_found');
    }
    return created;
  }

  private async buildMatchPlan(eventId: string) {
    const [tables, people, decks, history, event] = await Promise.all([
      this.store.listTables(eventId),
      this.store.listParticipants(eventId),
      this.store.listDecks(eventId),
      this.store.listMatchHistory(eventId),
      this.store.findEventById(eventId),
    ]);
    if (!event) {
      throw new EventNotFoundError();
    }
    const matchOptions = eventMatchOptions(event);
    const freeTables = tables.filter(
      (table) => table.status === PhysicalTableStatus.Free,
    );
    const byParticipant = decksMap(decks);
    const ready = people
      .filter(
        (row) =>
          row.status === ParticipantStatus.Ready && !row.limitedQueueMode,
      )
      .sort(compareReadyOrder);
    const result = createMatches(
      ready.map((row) => ({
        id: row.id,
        readyAt: row.readyAt?.getTime() ?? row.createdAt.getTime(),
        flexCredits: row.flexCredits,
        decks: (byParticipant.get(row.id) ?? []).map((deck) => ({
          id: deck.id,
          poolId: deck.poolId,
          preference: deck.preference,
        })),
      })),
      freeTables.filter(table => !table.area || table.area.seats > 0)
        .map((table) => ({ id: table.id, capacity: table.area?.seats })),
      { groups: history },
      matchOptions,
    );
    return { result, ready, people, event, history, freeTables };
  }

  async previewMatches(joinCode: string, hostToken: string) {
    const event = await this.requireHostToken(joinCode, hostToken);
    assertRollingMatchAllowed(event);
    if (event.tournamentState)
      throw new InvalidEventInputError(
        'Use the tournament schedule for tournament pairings.',
      );
    const { result, ready, people, history, freeTables } =
      await this.buildMatchPlan(event.id);
    const pods = result.matches.map((match) => {
      const ids = match.seats.map((seat) => seat.participantId);
      let repeatPairs = 0;
      for (let a = 0; a < ids.length; a += 1)
        for (let b = a + 1; b < ids.length; b += 1) {
          if (
            history.some(
              (group) => group.includes(ids[a]!) && group.includes(ids[b]!),
            )
          )
            repeatPairs += 1;
        }
      return {
        tableLabel: freeTables.find((t) => t.id === match.tableId)?.label ?? '',
        poolId: match.poolId,
        playerNames: ids.map(
          (id) => people.find((p) => p.id === id)!.displayName,
        ),
        repeatPairs,
        longestWaitSeconds: Math.max(
          0,
          ...ready
            .filter((p) => ids.includes(p.id))
            .map((p) =>
              Math.floor(
                (this.now().getTime() - (p.readyAt ?? p.createdAt).getTime()) /
                  1000,
              ),
            ),
        ),
      };
    });
    const waiting = result.unmatchedIds.map((id) => ({
      displayName: people.find((p) => p.id === id)!.displayName,
      reason:
        freeTables.length <= result.matches.length
          ? ('NO_FREE_TABLE' as const)
          : ('NO_COMPATIBLE_POD' as const),
    }));
    return {
      pods,
      waiting,
      readyCount: ready.length,
      freeTableCount: freeTables.length,
    };
  }

  private async runMatch(eventId: string): Promise<PublicPod[]> {
    const { result, people, event } = await this.buildMatchPlan(eventId);
    const created: PublicPod[] = [];
    for (const match of result.matches) {
      const treacheryRoles =
        event.gameMode === 'treachery'
          ? assignTreacheryRoles(match.seats.map((seat) => seat.participantId))
          : undefined;
      const treacheryIdentities = treacheryRoles
        ? assignTreacheryIdentities(treacheryRoles)
        : undefined;
      const pod = await this.store.createPod({
        eventId,
        tableId: match.tableId,
        poolId: match.poolId,
        seats: match.seats.map((seat) => ({
          participantId: seat.participantId,
          deckId: seat.deckId,
          assignedPoolId: seat.poolId,
          treacheryRole: treacheryRoles?.get(seat.participantId),
          treacheryIdentityId: treacheryIdentities?.get(seat.participantId),
        })),
      });
      for (const seat of match.seats) {
        const person = people.find((row) => row.id === seat.participantId);
        if (!person) {
          continue;
        }
        await this.store.updateParticipant(person.id, {
          status: ParticipantStatus.Matched,
          readyAt: person.readyAt,
          flexCredits: boundedFlex((person.flexCredits ?? 0) + seat.flexDelta),
        });
        if (seat.flexDelta !== 0) {
          await this.track(eventId, 'flex_concession_used');
        }
      }
      created.push({
        id: pod.id,
        tableLabel: pod.tableLabel,
        playerNames: pod.playerNames,
        status: pod.status,
        poolId: pod.poolId,
      });
    }
    if (created.length > 0) {
      await this.track(eventId, 'match_found');
    }
    return created;
  }

  private async present(
    participant: StoredParticipant,
    assignment?: StoredAssignment,
  ): Promise<PublicParticipant> {
    const [allDecks, allCompletions] = await Promise.all([
      this.store.listDecks(participant.eventId),
      this.store.listChallengeCompletions(participant.eventId),
    ]);
    const decks = allDecks.filter((row) => row.participantId === participant.id);
    const completions = allCompletions.filter(
      (row) => row.participantId === participant.id,
    );
    return toPublicParticipant(participant, assignment, decks, completions);
  }

  private async presentEvent(event: StoredEvent): Promise<PublicEvent> {
    let playgroupName: string | undefined;
    let hasPlaygroupSuggestions = false;
    if (event.playgroupId) {
      const [playgroup, guests] = await Promise.all([
        this.store.findPlaygroupById(event.playgroupId),
        this.store.listGuestProfilesByPlaygroup(event.playgroupId),
      ]);
      playgroupName = playgroup?.name;
      hasPlaygroupSuggestions =
        event.showReturningPlayerSuggestions && guests.length > 0;
    }
    return toPublicEvent(event, await this.resolvePack(event), {
      playgroupName,
      hasPlaygroupSuggestions,
    });
  }

  private async resolvePack(event: StoredEvent): Promise<ChallengePack> {
    const custom = await this.store.findChallengePack(
      event.id,
      event.challengePackId,
      event.challengePackVersion,
    );
    if (custom) {
      return custom;
    }
    if (
      event.challengePackId === OFFICIAL_COMMANDER_CHALLENGES.id &&
      event.challengePackVersion === OFFICIAL_COMMANDER_CHALLENGES.version
    ) {
      return OFFICIAL_COMMANDER_CHALLENGES;
    }
    throw new InvalidEventInputError(
      'This event uses a challenge pack version this server cannot score.',
    );
  }

  private async track(eventId: string, name: ProductEventName): Promise<void> {
    try {
      await this.store.insertProductEvent(eventId, name);
    } catch {
      /* Telemetry must never block a game action. */
    }
  }

  private async requireHostToken(
    joinCode: string,
    token: string,
  ): Promise<StoredEvent> {
    const stored = await this.requireByJoinCode(joinCode);
    if (token.startsWith('as1.')) {
      const account = await requireAuthenticatedAccount(
        this.store,
        this.identity,
        token,
      );
      if (!stored.ownerUserId || stored.ownerUserId !== account.id) {
        throw new EventManagementForbiddenError();
      }
      return stored;
    }
    const session = this.identity.hostEventSessions.verify(token);
    if (session.eventId !== stored.id) {
      throw new InvalidHostPinError();
    }
    return stored;
  }

  async startEmailAuth(input: {
    email: string;
    displayName?: string;
  }): Promise<{
    challengeId: string;
    email: string;
    expiresAt: string;
    devCode?: string;
  }> {
    if (!this.options.isDev) throw new InvalidAccountSessionError('Use Google to sign in.');
    return startEmailAuthFlow(
      this.store,
      {
        now: this.now(),
        exposeDevCode: true,
      },
      input,
    );
  }

  async verifyEmailAuth(input: {
    email: string;
    code: string;
    displayName?: string;
  }): Promise<{
    account: UserAccount;
    token: string;
    playgroups: Playgroup[];
  }> {
    if (!this.options.isDev) throw new InvalidAccountSessionError('Use Google to sign in.');
    return verifyEmailAuthFlow(
      this.store,
      this.identity,
      { now: this.now() },
      input,
    );
  }

  async loginWithGoogleAuth(google: VerifiedGoogleAccount): Promise<{
    account: UserAccount; token: string; playgroups: Playgroup[];
  }> {
    const stored = await this.store.upsertGoogleUserAccount({
      authUserId: `google:${google.subject}`,
      email: google.email,
      displayName: google.name.trim().slice(0, 24) || 'Host',
      allowLegacyEmailLink: google.authoritativeEmail,
    });
    if (!stored) {
      throw new GoogleSignInError('GOOGLE_ACCOUNT_LINK_REQUIRED',
        'This email belongs to an existing account that cannot be linked automatically. Use its original Google account or contact the host.', 409);
    }
    return {
      account: toPublicUserAccount(stored),
      token: this.identity.accountSessions.issue(stored.id).token,
      playgroups: (await this.store.listPlaygroupsByOwner(stored.id)).map(toPublicPlaygroup),
    };
  }

  async loginWithNeonAuth(input: {
    neonUserId: string;
    email?: string | null;
    displayName?: string;
  }): Promise<{
    account: UserAccount;
    token: string;
    playgroups: Playgroup[];
  }> {
    // A client-supplied subject is not a verified provider identity. This
    // compatibility shortcut is exclusive to development until JWT verification exists.
    if (!this.options.isDev) throw new InvalidAccountSessionError();
    return loginWithNeonAuthFlow(this.store, this.identity, input);
  }

  async savePreviousResults(token: string, input: unknown) {
    const account = await requireAuthenticatedAccount(this.store, this.identity, token);
    if (input === null) {
      await this.store.updateUserAccount(account.id, { previousResults: null });
    } else {
      if (!validPreviousResults(input)) throw new InvalidEventInputError('Check your game and result counts.');
      const { gamesPlayed, wins, losses, draws } = input;
      await this.store.updateUserAccount(account.id, { previousResults: { gamesPlayed, wins, losses, draws } });
    }
    return { ok: true };
  }

  // Developer mode controls discoverability only. Limit every operation to the
  // signed-in account and derive eligible games from the same query as its stats.
  async reviewHistoryCleanup(token: string) {
    const account = await requireAuthenticatedAccount(this.store, this.identity, token);
    const guests = await this.store.listGuestProfilesByLinkedUser(account.id);
    const games = await personalHistoryRecords(this.store, account, guests.map(g => g.id));
    const revision = createHash('sha256').update(JSON.stringify([
      account.id, games.map(game => game.id).sort(), account.previousResults, account.mythicTotals,
    ])).digest('hex');
    return { accountId: account.id, games, revision, hasTotals: Boolean(account.previousResults || Object.keys(account.mythicTotals ?? {}).length) };
  }

  async removePersonalHistory(token: string, body: unknown) {
    const input = (body ?? {}) as { revision?: unknown; ids?: unknown; clearTotals?: unknown; confirm?: unknown };
    if (input.confirm !== 'DELETE' || typeof input.clearTotals !== 'boolean' || !Array.isArray(input.ids) ||
        !input.ids.every(id => typeof id === 'string') || (!input.ids.length && !input.clearTotals)) {
      throw new InvalidEventInputError('Confirm which history to remove.');
    }
    const { accountId, games, revision } = await this.reviewHistoryCleanup(token);
    const ids = new Set(input.ids);
    const selected = games.filter(game => ids.has(game.id));
    if (input.revision !== revision || selected.length !== ids.size ||
        (input.clearTotals && selected.length !== games.length)) {
      throw new InvalidEventInputError('History changed. Reopen cleanup to review your games.');
    }
    const shared: string[] = [];
    const imported: string[] = [];
    for (const game of selected) {
      if (game.source === 'MYTHIC_TOOLS' && game.sourceType === 'MANUAL' && game.sourceId.startsWith(accountId + ':')) {
        imported.push(game.id);
      } else {
        shared.push(game.id);
      }
    }
    await this.store.removePersonalHistory(accountId, shared, imported, input.clearTotals);
    return { removed: selected.length };
  }

  async removeMythicGames(token: string) {
    const account = await requireAuthenticatedAccount(this.store, this.identity, token);
    await this.store.removeMythicGames(account.id);
    return { ok: true };
  }

  async saveMythicTotals(token: string, body: unknown) {
    const account = await requireAuthenticatedAccount(this.store, this.identity, token);
    const input = (body ?? {}) as Partial<MythicTotals> & { remove?: boolean };
    const { commander, format, wins, losses, draws } = input;
    if (typeof commander !== 'string' || !commander.trim() || commander.length > 150 ||
        /[\x00-\x1f]/.test(commander) ||
        (format !== 'commander' && format !== 'duel-commander') ||
        typeof wins !== 'number' || typeof losses !== 'number' || typeof draws !== 'number' ||
        ![wins, losses, draws].every(n => Number.isInteger(n) && n >= 0) ||
        wins + losses + draws < 1 || wins + losses + draws > 1000000) {
      throw new InvalidEventInputError('Invalid deck totals.');
    }
    const row = { commander: commander.trim(), format, wins, losses, draws } satisfies MythicTotals;
    const key = mythicKey(row);
    await this.store.updateUserAccount(account.id, {
      mythic: { key, value: input.remove === true ? null : row },
    });
    return { ok: true };
  }

  async importMythicHistory(token: string, body: unknown) {
    const account = await requireAuthenticatedAccount(this.store, this.identity, token);
    return importMythicGames(this.store, account.id, body);
  }

  async getMyAccount(accountToken: string): Promise<{
    account: UserAccount;
    playgroups: Playgroup[];
    stats: DerivedStats;
    recentGames: GameRecord[];
    linkedGuests: GuestProfile[];
    claimableGuests: Array<{ guest: GuestProfile; playgroupName: string }>;
  }> {
    const account = await requireAuthenticatedAccount(
      this.store,
      this.identity,
      accountToken,
    );
    return buildAccountDashboard(this.store, account);
  }

  async updateMyAccount(
    accountToken: string,
    input: { displayName: string; avatar?: UserAccount['avatar'] },
  ): Promise<{ account: UserAccount }> {
    const account = await requireAuthenticatedAccount(
      this.store,
      this.identity,
      accountToken,
    );
    const displayName = assertDisplayName(input.displayName);
    const updated = await this.store.updateUserAccount(account.id, {
      displayName,
      avatar: input.avatar,
    });
    return { account: toPublicUserAccount(updated) };
  }

  async deleteMyAccount(accountToken: string): Promise<void> {
    const account = await requireAuthenticatedAccount(
      this.store,
      this.identity,
      accountToken,
    );
    await this.store.deleteUserAccount(account.id);
  }

  async inviteGuest(accountToken: string, playgroupId: string, guestId: string) {
    await requireOwnedPlaygroup(this.store, this.identity, accountToken, playgroupId);
    return inviteGuest(this.store, playgroupId, guestId, this.now());
  }

  async reviewGuestClaim(token: string, input: ClaimRequest) {
    const account = await requireAuthenticatedAccount(this.store, this.identity, token);
    return (await prepareClaim(this.store, account, input, this.now())).preview;
  }

  async linkGuestToAccount(token: string, input: ClaimRequest) {
    const account = await requireAuthenticatedAccount(this.store, this.identity, token);
    return acceptClaim(this.store, account, input, this.now());
  }

  async createPlaygroup(
    accountToken: string,
    input: {
      name: string;
      guestIdentityVerification?: GuestIdentityVerification;
    },
  ): Promise<Playgroup> {
    const account = await requireAuthenticatedAccount(
      this.store,
      this.identity,
      accountToken,
    );
    const name = assertPlaygroupName(input.name);
    const created = await this.store.insertPlaygroup({
      ownerUserId: account.id,
      name,
      guestIdentityVerification: input.guestIdentityVerification,
    });
    return toPublicPlaygroup(created);
  }

  async listMyPlaygroups(accountToken: string): Promise<Playgroup[]> {
    const account = await requireAuthenticatedAccount(
      this.store,
      this.identity,
      accountToken,
    );
    const rows = await this.store.listPlaygroupsByOwner(account.id);
    return rows.map(toPublicPlaygroup);
  }

  async listAdminPlaygroups(offset: number, limit: number): Promise<Playgroup[]> {
    return (await this.store.listPlaygroupsForAdmin(offset, limit)).map(toPublicPlaygroup);
  }

  async getAdminPlaygroupOverview(playgroupId: string): Promise<PlaygroupOverview | null> {
    const playgroup = await this.store.findPlaygroupById(playgroupId);
    return playgroup ? buildPlaygroupOverview(this.store, playgroup) : null;
  }

  async getPlaygroupOverview(
    accountToken: string,
    playgroupId: string,
  ): Promise<PlaygroupOverview> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    return buildPlaygroupOverview(this.store, playgroup);
  }

  async updatePlaygroup(
    accountToken: string,
    playgroupId: string,
    patch: {
      name?: string;
      guestIdentityVerification?: GuestIdentityVerification;
    },
  ): Promise<Playgroup> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    const updated = await this.store.updatePlaygroup(playgroup.id, {
      ...(patch.name !== undefined
        ? { name: assertPlaygroupName(patch.name) }
        : {}),
      ...(patch.guestIdentityVerification !== undefined
        ? { guestIdentityVerification: patch.guestIdentityVerification }
        : {}),
    });
    return toPublicPlaygroup(updated);
  }

  async deletePlaygroup(
    accountToken: string,
    playgroupId: string,
  ): Promise<void> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    await this.store.deletePlaygroup(playgroup.id);
  }

  async createGuestProfile(
    accountToken: string,
    playgroupId: string,
    input: { displayName: string; allowDuplicate?: boolean },
  ): Promise<GuestProfile> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    const displayName = assertDisplayName(input.displayName);
    const existing = await this.store.listGuestProfilesByPlaygroup(
      playgroup.id,
    );
    if (
      !input.allowDuplicate &&
      existing.some(
        (g) => g.displayName.toLowerCase() === displayName.toLowerCase(),
      )
    ) {
      throw new DuplicateGuestNameError(displayName);
    }
    const created = await this.store.insertGuestProfile({
      playgroupId: playgroup.id,
      displayName,
    });
    return toPublicGuestProfile(created);
  }

  async updateGuestProfile(
    accountToken: string,
    playgroupId: string,
    guestId: string,
    patch: { displayName?: string; archived?: boolean },
  ): Promise<GuestProfile> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    const guest = await this.store.findGuestProfileById(guestId);
    if (!guest || guest.playgroupId !== playgroup.id) {
      throw new GuestProfileNotFoundError();
    }
    const updated = await this.store.updateGuestProfile(guest.id, {
      ...(patch.displayName !== undefined
        ? { displayName: assertDisplayName(patch.displayName) }
        : {}),
      ...(patch.archived !== undefined
        ? { archivedAt: patch.archived ? this.now() : null }
        : {}),
    });
    return toPublicGuestProfile(updated);
  }

  async deleteGuestProfile(
    accountToken: string,
    playgroupId: string,
    guestId: string,
  ): Promise<void> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    const guest = await this.store.findGuestProfileById(guestId);
    if (!guest || guest.playgroupId !== playgroup.id) {
      throw new GuestProfileNotFoundError();
    }
    await this.store.deleteGuestProfile(guest.id);
  }

  async mergeGuestProfiles(
    accountToken: string,
    playgroupId: string,
    sourceGuestId: string,
    targetGuestId: string,
  ): Promise<GuestProfile> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    if (sourceGuestId === targetGuestId) {
      throw new InvalidEventInputError(
        'Choose two different guest profiles to merge.',
      );
    }
    const [source, target] = await Promise.all([sourceGuestId, targetGuestId].map(id => this.store.findGuestProfileById(id)));
    if (source?.linkedUserAccountId && target?.linkedUserAccountId && source.linkedUserAccountId !== target.linkedUserAccountId) {
      throw new InvalidEventInputError('Cannot merge players linked to different accounts.');
    }
    const merged = await this.store.mergeGuestProfiles({
      playgroupId: playgroup.id,
      sourceGuestId,
      targetGuestId,
    });
    return toPublicGuestProfile(merged);
  }

  async createSavedDeckProfile(
    accountToken: string,
    playgroupId: string,
    guestId: string,
    input: {
      format?: string;
      deckName?: string;
      commanderName?: string;
      commanderScryfallId?: string;
      commanders?: CommanderSelection[];
      bracket?: number;
      poolId?: string;
      preferred?: boolean;
    },
  ): Promise<SavedDeckProfile> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    const guest = await this.store.findGuestProfileById(guestId);
    if (!guest || guest.playgroupId !== playgroup.id) {
      throw new GuestProfileNotFoundError();
    }
    const normalized = normalizeSavedDeckInput(input);
    const existing = await this.store.listSavedDeckProfilesByGuest(guest.id);
    const created = await this.store.insertSavedDeckProfile({
      playgroupId: playgroup.id,
      guestProfileId: guest.id,
      ...normalized,
      preferred: normalized.preferred || existing.length === 0,
    });
    return toPublicSavedDeckProfile(created);
  }

  async updateSavedDeckProfile(
    accountToken: string,
    playgroupId: string,
    guestId: string,
    deckId: string,
    patch: {
      format?: string;
      deckName?: string;
      commanderName?: string;
      commanderScryfallId?: string;
      commanders?: CommanderSelection[];
      bracket?: number;
      poolId?: string;
      preferred?: boolean;
      archived?: boolean;
    },
  ): Promise<SavedDeckProfile> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    const guest = await this.store.findGuestProfileById(guestId);
    if (!guest || guest.playgroupId !== playgroup.id) {
      throw new GuestProfileNotFoundError();
    }
    const existing = await this.store.findSavedDeckProfileById(deckId);
    if (!existing || existing.guestProfileId !== guest.id) {
      throw new SavedDeckNotFoundError();
    }
    const merged = normalizeSavedDeckInput({
      format: patch.format ?? existing.format,
      deckName:
        patch.deckName !== undefined
          ? patch.deckName
          : (existing.deckName ?? undefined),
      commanderName:
        patch.commanderName !== undefined
          ? patch.commanderName
          : (existing.commanderName ?? undefined),
      commanderScryfallId:
        patch.commanderScryfallId !== undefined
          ? patch.commanderScryfallId
          : (existing.commanderScryfallId ?? undefined),
      commanders:
        patch.commanders !== undefined ? patch.commanders : existing.commanders,
      bracket:
        patch.bracket !== undefined
          ? patch.bracket
          : (existing.bracket ?? undefined),
      poolId: patch.poolId ?? existing.poolId,
      preferred:
        patch.preferred !== undefined ? patch.preferred : existing.preferred,
    });
    const updated = await this.store.updateSavedDeckProfile(existing.id, {
      ...merged,
      ...(patch.archived !== undefined
        ? { archivedAt: patch.archived ? this.now() : null }
        : {}),
    });
    return toPublicSavedDeckProfile(updated);
  }

  async deleteSavedDeckProfile(
    accountToken: string,
    playgroupId: string,
    guestId: string,
    deckId: string,
  ): Promise<void> {
    const { playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    const guest = await this.store.findGuestProfileById(guestId);
    if (!guest || guest.playgroupId !== playgroup.id) {
      throw new GuestProfileNotFoundError();
    }
    const existing = await this.store.findSavedDeckProfileById(deckId);
    if (!existing || existing.guestProfileId !== guest.id) {
      throw new SavedDeckNotFoundError();
    }
    await this.store.deleteSavedDeckProfile(existing.id);
  }

  async recordLocalPlaygroupGame(
    accountToken: string,
    playgroupId: string,
    input: {
      clientGameId: string;
      gameMode: GameMode;
      rulesFormat?: RulesFormat;
      poolId?: string;
      durationSeconds?: number;
      startedAt?: string;
      endedAt?: string;
      seats: Array<{
        guestProfileId?: string;
        userAccountId?: string;
        displayName: string;
        savedDeckProfileId?: string;
        deckName?: string;
        commanderName?: string;
        commanderScryfallId?: string;
        bracket?: number;
        resultType?: GameResultType;
        placement?: number;
        teamId?: string;
      }>;
    },
  ): Promise<GameRecord> {
    const { account, playgroup } = await requireOwnedPlaygroup(
      this.store,
      this.identity,
      accountToken,
      playgroupId,
    );
    const sourceId = input.clientGameId.trim();
    if (!sourceId || sourceId.length > 120) {
      throw new InvalidEventInputError('clientGameId is required.');
    }
    if (!Array.isArray(input.seats) || input.seats.length < 2) {
      throw new InvalidEventInputError(
        'A recorded game requires at least 2 participants.',
      );
    }
    const now = this.now();
    const seenGuests = new Set<string>();
    const seenAccounts = new Set<string>();
    const accounts = new Map<string, string | null>();
    for (const seat of input.seats) {
      let id: string | null = null;
      if (seat.guestProfileId) {
        const guest = await this.store.findGuestProfileById(seat.guestProfileId);
        if (!guest || guest.archivedAt || guest.playgroupId !== playgroup.id || seenGuests.has(guest.id)) {
          throw new InvalidEventInputError('Select a different saved player for each seat in this playgroup.');
        }
        seenGuests.add(guest.id);
        id = guest.linkedUserAccountId;
        accounts.set(guest.id, id);
      } else if (seat.userAccountId === account.id) {
        id = account.id;
      }
      if ((seat.userAccountId && seat.userAccountId !== id) || (id && seenAccounts.has(id))) {
        throw new InvalidEventInputError('Account does not match this seat or is already playing.');
      }
      if (id) seenAccounts.add(id);
      if (seat.savedDeckProfileId) {
        const deck = await this.store.findSavedDeckProfileById(seat.savedDeckProfileId);
        if (!deck || deck.playgroupId !== playgroup.id || deck.guestProfileId !== seat.guestProfileId) {
          throw new InvalidEventInputError('Deck does not belong to this player.');
        }
      }
    }
    const stored = await this.store.upsertGameRecord({
      source: 'PODYGUARD',
      sourceType: 'LOCAL_PLAY',
      sourceId: `${playgroup.id}:${sourceId}`,
      playgroupId: playgroup.id,
      gameMode: parseGameMode(input.gameMode),
      format: input.rulesFormat ?? 'commander',
      poolId: input.poolId ?? null,
      durationSeconds: input.durationSeconds ?? null,
      startedAt: input.startedAt ? new Date(input.startedAt) : null,
      endedAt: input.endedAt ? new Date(input.endedAt) : now,
      participants: input.seats.map((seat) => ({
        userAccountId: seat.guestProfileId ? accounts.get(seat.guestProfileId) : seat.userAccountId ?? null,
        guestProfileId: seat.guestProfileId ?? null,
        displayNameSnapshot: assertDisplayName(seat.displayName),
        savedDeckProfileId: seat.savedDeckProfileId ?? null,
        deckNameSnapshot: seat.deckName?.trim() || null,
        commanderNameSnapshot: seat.commanderName?.trim() || null,
        commanderScryfallIdSnapshot: seat.commanderScryfallId?.trim() || null,
        bracketSnapshot: seat.bracket ?? null,
        resultType: seat.resultType ?? 'COMPLETED_NO_WINNER',
        placement: seat.placement ?? null,
        teamId: seat.teamId ?? null,
      })),
    });
    return toPublicGameRecord(stored);
  }

  private async requireParticipant(
    eventId: string,
    token: string,
  ): Promise<StoredParticipant> {
    let identity;
    try {
      identity = this.identity.participantSessions.verify(token);
    } catch {
      throw new InvalidParticipantSessionError();
    }
    if (identity.eventId !== eventId) {
      throw new InvalidParticipantSessionError();
    }
    const participant = await this.store.findParticipantById(
      identity.participantId,
    );
    if (!participant || participant.eventId !== eventId) {
      throw new InvalidParticipantSessionError();
    }
    return participant;
  }

  private async requireTable(
    eventId: string,
    tableId: string,
  ): Promise<StoredTable> {
    const table = await this.store.findTableById(tableId);
    if (!table || table.eventId !== eventId) {
      throw new TableNotFoundError();
    }
    return table;
  }

  private async snapshotTable(
    eventId: string,
    tableId: string,
  ): Promise<PublicTable> {
    const tables = await this.listTablesByEventId(eventId);
    const table = tables.find((row) => row.id === tableId);
    if (!table) {
      throw new TableNotFoundError();
    }
    return table;
  }

  private async listTablesByEventId(eventId: string): Promise<PublicTable[]> {
    const [rows, assignments, people] = await Promise.all([
      this.store.listTables(eventId),
      this.store.listAssignments(eventId),
      this.store.listParticipants(eventId),
    ]);
    return rows.map((row) =>
      toPublicTable(
        row,
        seatedNamesForTable(row.id, assignments, people),
        podStatusForTable(row.id, assignments),
        poolIdForTable(row.id, assignments),
        trackerUsedForTable(row.id, assignments),
        playingStartedAtForTable(row.id, assignments),
        assignments.find(assignment => assignment.tableId === row.id)?.podId,
      ),
    );
  }

  private now(): Date {
    return this.options.now?.() ?? new Date();
  }

  private requireTournament(stored: StoredEvent): TournamentState {
    if (!stored.tournamentState) {
      throw new InvalidParticipantTransitionError(
        'This is a casual event, not a tournament.',
      );
    }
    return normalizeTournamentState(stored.tournamentState);
  }

  private async requireByJoinCode(joinCode: string): Promise<StoredEvent> {
    const stored = await this.store.findEventByJoinCode(joinCode);
    if (!stored || stored.expiresAt.getTime() <= this.now().getTime()) {
      throw new EventNotFoundError();
    }
    return stored;
  }
}

/** Host can toggle leftover 3s for Commander; other modes keep fixed policies. */
function resolveAllowThreePods(
  gameMode: GameMode,
  preferredPodSize: number,
  requested: boolean,
): boolean {
  if (
    gameMode === 'assassin' ||
    gameMode === 'multiplayer' ||
    gameMode === 'commander'
  ) {
    return gameMode === 'commander' ? requested : true;
  }
  if (
    gameMode === 'treachery' ||
    gameMode === 'duel' ||
    gameMode === 'duel-commander' ||
    gameMode === 'brawl'
  ) {
    return false;
  }
  void preferredPodSize;
  return requested;
}

/** Host can toggle 5-pods for Commander; size-gated modes follow preferred size. */
function resolveAllowFivePods(
  gameMode: GameMode,
  preferredPodSize: number,
  requested: boolean,
): boolean {
  if (gameMode === 'commander') {
    return requested;
  }
  if (
    gameMode === 'treachery' ||
    gameMode === 'assassin' ||
    gameMode === 'multiplayer'
  ) {
    return preferredPodSize >= 5;
  }
  return false;
}

export function normalizeLimitedModeConfigs(
  input: LimitedEventModeConfig[] | undefined,
): LimitedEventModeConfig[] {
  if (!input) return [];
  const seen = new Set<LimitedMode>();
  return input.map((config) => {
    if (!isLimitedMode(config.mode) || seen.has(config.mode)) {
      throw new InvalidEventInputError(
        'Each Limited mode may be configured once.',
      );
    }
    seen.add(config.mode);
    const domain = limitedModeConfig(config.mode);
    if (!domain.supportedMatchStructures.includes(config.matchStructure)) {
      throw new InvalidEventInputError(
        `${config.mode} does not support that match structure.`,
      );
    }
    const integers = [
      config.minCohortSize,
      ...(config.draftMinutes === undefined ? [] : [config.draftMinutes]),
      config.deckbuildingMinutes,
      config.roundMinutes,
    ];
    if (integers.some((value) => !Number.isInteger(value) || value < 1)) {
      throw new InvalidEventInputError(
        'Limited sizes and timer minutes must be positive integers.',
      );
    }
    if (
      config.preferredCohortSize !== undefined &&
      (!Number.isInteger(config.preferredCohortSize) ||
        config.preferredCohortSize < config.minCohortSize)
    ) {
      throw new InvalidEventInputError(
        'Limited preferred cohort size must meet its minimum.',
      );
    }
    if (
      config.maxCohortSize !== undefined &&
      (config.maxCohortSize < config.minCohortSize ||
        (config.preferredCohortSize !== undefined &&
          config.preferredCohortSize > config.maxCohortSize))
    ) {
      throw new InvalidEventInputError(
        'Limited cohort sizes must be ordered minimum, preferred, maximum.',
      );
    }
    if (
      config.totalRounds !== 'AUTO' &&
      (!Number.isInteger(config.totalRounds) || config.totalRounds < 1)
    ) {
      throw new InvalidEventInputError(
        'Limited rounds must be AUTO or a positive integer.',
      );
    }
    try {
      if (config.tablePlan) validateLimitedTablePlan(config.tablePlan,
        config.preferredCohortSize ?? config.minCohortSize, domain.hasDraftPhase);
      validateLimitedCohortSize(config.mode, config.minCohortSize, {
        allowUndersizedLaunch: true,
        preferredCohortSize: config.preferredCohortSize,
        minCohortSize: config.minCohortSize,
        maxCohortSize: config.maxCohortSize,
      });
      if (config.maxCohortSize !== undefined) {
        validateLimitedCohortSize(config.mode, config.maxCohortSize, {
          allowUndersizedLaunch: true,
          preferredCohortSize: config.preferredCohortSize,
          minCohortSize: config.minCohortSize,
          maxCohortSize: config.maxCohortSize,
        });
      }
    } catch (error) {
      throw new InvalidEventInputError(
        error instanceof Error ? error.message : 'Invalid Limited cohort sizes.',
      );
    }
    return {
      ...config,
      enabled: config.enabled === true,
      allowUndersizedLaunch: config.allowUndersizedLaunch === true,
    };
  });
}

function requireLimitedConfig(
  event: StoredEvent,
  mode: LimitedMode,
): LimitedEventModeConfig {
  const config = event.limitedModeConfigs.find((row) => row.mode === mode);
  if (!config) {
    throw new InvalidParticipantTransitionError(
      `${mode} is not configured for this event.`,
    );
  }
  return config;
}

function requireEnabledLimitedConfig(
  event: StoredEvent,
  mode: LimitedMode,
): LimitedEventModeConfig {
  const config = requireLimitedConfig(event, mode);
  if (!config.enabled) {
    throw new InvalidParticipantTransitionError(
      `${mode} is not enabled for this event.`,
    );
  }
  return config;
}

function compareLimitedQueueOrder(
  left: StoredParticipant,
  right: StoredParticipant,
): number {
  return (
    (left.limitedQueuedAt?.getTime() ?? left.createdAt.getTime()) -
      (right.limitedQueuedAt?.getTime() ?? right.createdAt.getTime()) ||
    left.id.localeCompare(right.id)
  );
}

function limitedQueueSummaries(
  event: StoredEvent,
  participants: StoredParticipant[],
) {
  return event.limitedModeConfigs.map((config) => {
    const queue = participants
      .filter((participant) => participant.limitedQueueMode === config.mode)
      .sort(compareLimitedQueueOrder);
    return {
      mode: config.mode,
      participantIds: queue.map((participant) => participant.id),
      waitingCount: queue.length,
      preferredCohortSize: config.preferredCohortSize,
      oldestReadyAt: queue[0]?.limitedQueuedAt?.toISOString(),
    };
  });
}

function gameWinnersFromTotals(
  aWins: number,
  bWins: number,
  outcome?: LimitedMatchOutcome | null,
): Array<LimitedGameWinner | null> {
  if (aWins === 0) return Array<LimitedGameWinner>(bWins).fill('B');
  if (bWins === 0) return Array<LimitedGameWinner>(aWins).fill('A');
  if (aWins + bWins === 3) {
    if (outcome === 'PLAYER_A_WIN') return [null, null, 'A'];
    if (outcome === 'PLAYER_B_WIN') return [null, null, 'B'];
  }
  return Array<null>(aWins + bWins).fill(null);
}

function recordedLimitedGames(match: StoredLimitedMatch): Array<LimitedGameWinner | null> {
  return match.gameWinners ?? gameWinnersFromTotals(
    match.playerAGameWins ?? 0, match.playerBGameWins ?? 0, match.outcome,
  );
}

function extendLimitedGameWinners(
  match: StoredLimitedMatch,
  score: Pick<LimitedResultInput, 'playerAGameWins' | 'playerBGameWins'> & { outcome?: LimitedMatchOutcome },
): StoredLimitedMatch['gameWinners'] {
  if (match.bestOf !== 3) return null;

  const addedA = score.playerAGameWins - (match.playerAGameWins ?? 0);
  const addedB = score.playerBGameWins - (match.playerBGameWins ?? 0);
  if (addedA < 0 || addedB < 0) {
    return gameWinnersFromTotals(score.playerAGameWins, score.playerBGameWins, score.outcome);
  }

  const previous = recordedLimitedGames(match);
  // If an older client submits a whole score at once, any mixed wins
  // before the deciding game have no recoverable order.
  if (addedA > 0 && addedB > 0 && score.outcome === 'PLAYER_A_WIN') {
    return [...previous, ...gameWinnersFromTotals(addedA - 1, addedB), 'A'];
  }
  if (addedA > 0 && addedB > 0 && score.outcome === 'PLAYER_B_WIN') {
    return [...previous, ...gameWinnersFromTotals(addedA, addedB - 1), 'B'];
  }
  return [...previous, ...gameWinnersFromTotals(addedA, addedB)];
}

function toLimitedMatch(match: StoredLimitedMatch) {
  return {
    id: match.id,
    roundNumber: match.roundNumber,
    position: match.position,
    playerAId: match.playerAId,
    playerBId: match.playerBId ?? undefined,
    tableId: match.tableId ?? undefined,
    tableLabel: match.tableLabel ?? undefined,
    status: match.status,
    bestOf: match.bestOf,
    outcome: match.outcome ?? undefined,
    playerAGameWins: match.playerAGameWins ?? undefined,
    playerBGameWins: match.playerBGameWins ?? undefined,
    gameWinners: match.bestOf === 3 ? recordedLimitedGames(match) : undefined,
    currentGameStartedAt: match.currentGameStartedAt?.toISOString(),
    reportedAt: match.reportedAt?.toISOString(),
  };
}

function toSeatState(participant: StoredLimitedParticipant) {
  return {
    participantId: participant.participantId,
    seat: participant.draftSeat,
    seated: participant.seatedConfirmed,
    dropped: participant.status === 'DROPPED',
  };
}

function toPublicLimitedSession(
  session: StoredLimitedSession,
  now?: Date,
): PublicLimitedSession {
  const rounds = session.rounds.map((round) => ({
    id: round.id,
    number: round.number,
    status: round.status,
    matches: round.matches.map(toLimitedMatch),
    createdAt: round.createdAt.toISOString(),
    startedAt: round.startedAt?.toISOString(),
    completedAt: round.completedAt?.toISOString(),
  }));
  return {
    id: session.id,
    mode: session.mode,
    status: session.status,
    label: session.label,
    participants: session.participants.map((participant) => ({
      participantId: participant.participantId,
      displayName: participant.displayName,
      status: participant.status,
      joinedAt: participant.joinedAt.toISOString(),
      assignedAt: participant.assignedAt?.toISOString(),
      draftSeat: participant.draftSeat ?? undefined,
      seated: participant.seatedConfirmed,
      droppedAt: participant.droppedAt?.toISOString(),
    })),
    rounds,
    standings: calculateLimitedStandings(
      session.participants.map((participant) => ({
        participantId: participant.participantId,
        displayName: participant.displayName,
        dropped: participant.status === 'DROPPED',
      })),
      rounds.flatMap((round) => round.matches),
    ),
    matchStructure: session.matchStructure,
    pairingPolicy: session.pairingPolicy,
    preferredCohortSize: session.preferredCohortSize ?? undefined,
    minCohortSize: session.minCohortSize,
    maxCohortSize: session.maxCohortSize ?? undefined,
    allowUndersizedLaunch: session.allowUndersizedLaunch,
    currentRound: session.currentRound ?? undefined,
    totalRounds: session.totalRounds,
    draftTableIds: session.draftTableIds,
    phaseAcks: session.phaseAcks ?? [],
    seatLayout: session.seatLayout === 'long' ? 'long' : 'square',
    draftPod: {
      id: session.id,
      sessionId: session.id,
      tableIds: session.draftTableIds,
      seats: session.participants
        .filter(
          (participant) =>
            participant.draftSeat !== null &&
            participant.status !== 'DROPPED',
        )
        .map((participant) => ({
          participantId: participant.participantId,
          seat: participant.draftSeat!,
        }))
        .sort((left, right) => left.seat - right.seat),
    },
    timer:
      session.timer &&
      now &&
      session.timer.status === 'RUNNING' &&
      new Date(session.timer.targetAt).getTime() <= now.getTime()
        ? { ...session.timer, status: 'EXPIRED' }
        : session.timer ?? undefined,
    createdAt: session.createdAt.toISOString(),
    startedAt: session.startedAt?.toISOString(),
    completedAt: session.completedAt?.toISOString(),
  };
}

function nextLimitedPhases(
  session: StoredLimitedSession,
): LimitedSessionStatus[] {
  if (session.status === 'SEATING') {
    return [session.mode === 'SEALED' ? 'DECKBUILDING' : 'DRAFTING'];
  }
  if (session.status === 'DRAFTING') return ['DECKBUILDING'];
  if (session.status === 'DECKBUILDING') return ['BETWEEN_ROUNDS'];
  return [];
}

function timerPhaseForStatus(
  status: LimitedSessionStatus,
): LimitedTimerPhase | undefined {
  if (status === 'DRAFTING') return 'DRAFTING';
  if (status === 'DECKBUILDING') return 'DECKBUILDING';
  if (status === 'ROUND_ACTIVE') return 'ROUND';
  return undefined;
}

function requireLimitedMatch(
  session: StoredLimitedSession,
  matchId: string,
): StoredLimitedMatch {
  const match = session.rounds
    .flatMap((round) => round.matches)
    .find((candidate) => candidate.id === matchId);
  if (!match) throw new LimitedSessionNotFoundError();
  return match;
}

function validatePreviousGameWins(match: StoredLimitedMatch, previous: unknown): void {
  if (previous === undefined) return;
  if (!Array.isArray(previous) || previous.length !== 2) {
    throw new InvalidEventInputError('Include both players’ previous game-win totals.');
  }
  if (previous[0] !== (match.playerAGameWins ?? 0) || previous[1] !== (match.playerBGameWins ?? 0)) {
    throw new LimitedPersistenceConflictError('The match score changed. Refresh before reporting the game.');
  }
}

function validateLimitedResult(
  match: StoredLimitedMatch,
  result: LimitedResultInput,
): void {
  if (!match.playerBId || result.outcome === 'BYE') {
    throw new InvalidEventInputError('A played match cannot be reported as a bye.');
  }
  if (
    !Number.isInteger(result.playerAGameWins) ||
    !Number.isInteger(result.playerBGameWins) ||
    result.playerAGameWins < 0 ||
    result.playerBGameWins < 0
  ) {
    throw new InvalidEventInputError('Limited game wins must be non-negative integers.');
  }
  const winsNeeded = match.bestOf === 1 ? 1 : 2;
  if (
    result.playerAGameWins > winsNeeded ||
    result.playerBGameWins > winsNeeded ||
    result.playerAGameWins + result.playerBGameWins > match.bestOf
  ) {
    throw new InvalidEventInputError('Limited game wins exceed the match structure.');
  }
  if (
    (result.outcome === 'PLAYER_A_WIN' &&
      (result.playerAGameWins !== winsNeeded ||
        result.playerAGameWins <= result.playerBGameWins)) ||
    (result.outcome === 'PLAYER_B_WIN' &&
      (result.playerBGameWins !== winsNeeded ||
        result.playerBGameWins <= result.playerAGameWins)) ||
    (result.outcome === 'DRAW' &&
      result.playerAGameWins !== result.playerBGameWins) ||
    (result.outcome === 'DOUBLE_LOSS' &&
      (result.playerAGameWins !== 0 || result.playerBGameWins !== 0))
  ) {
    throw new InvalidEventInputError('Limited result and game wins disagree.');
  }
}

function limitedModeLabel(mode: LimitedMode): string {
  return mode === 'BOOSTER_DRAFT'
    ? 'Traditional Draft'
    : mode === 'WINSTON_DRAFT'
      ? 'Winston Draft'
    : mode === 'PICK_TWO_DRAFT'
      ? 'Pick-Two Draft'
      : 'Sealed';
}

function averageLimitedMetric(
  values: number[],
): { average: number; count: number } | null {
  return values.length === 0
    ? null
    : {
        average:
          values.reduce((sum, value) => sum + value, 0) / values.length,
        count: values.length,
      };
}

function summarizeLimitedMetric(
  values: number[],
): { average: number; p95: number; max: number } | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const p95Index = Math.min(
    sorted.length - 1,
    Math.ceil(sorted.length * 0.95) - 1,
  );
  return {
    average: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
    p95: sorted[p95Index] ?? 0,
    max: sorted.at(-1) ?? 0,
  };
}

function toPublicEvent(
  event: StoredEvent,
  pack: ChallengePack = OFFICIAL_COMMANDER_CHALLENGES,
  playgroupMeta?: {
    playgroupName?: string;
    hasPlaygroupSuggestions?: boolean;
  },
): PublicEvent {
  return {
    id: event.id,
    name: event.name,
    pregameAgreement: event.pregameAgreement ?? {},
    joinCode: event.joinCode,
    status: event.status,
    gameMode: event.gameMode,
    rulesFormat: event.rulesFormat,
    allowThreePods: event.allowThreePods,
    allowFivePods: event.allowFivePods,
    preferredPodSize: event.preferredPodSize,
    ...(event.operationMode ? { operationMode: event.operationMode } : {}),
    ...(event.roundState ? { rounds: event.roundState } : {}),
    ...(event.tournamentFormat
      ? {
          tournamentFormat: event.tournamentFormat,
          tournament: event.tournamentState
            ? normalizeTournamentState(event.tournamentState)
            : undefined,
        }
      : {}),
    limitedModeConfigs: event.limitedModeConfigs,
    lifetimeHours: Math.max(
      1,
      Math.round(
        (event.expiresAt.getTime() - event.createdAt.getTime()) / (60 * 60 * 1000),
      ),
    ),
    expiresAt: event.expiresAt.toISOString(),
    challengePackId: event.challengePackId,
    challengePackVersion: event.challengePackVersion,
    challengePack: pack,
    ...(event.playgroupId ? { playgroupId: event.playgroupId } : {}),
    ...(playgroupMeta?.playgroupName
      ? { playgroupName: playgroupMeta.playgroupName }
      : {}),
    showReturningPlayerSuggestions: event.showReturningPlayerSuggestions,
    ...(playgroupMeta?.hasPlaygroupSuggestions !== undefined
      ? { hasPlaygroupSuggestions: playgroupMeta.hasPlaygroupSuggestions }
      : {}),
  };
}

function toPublicParticipant(
  row: StoredParticipant,
  assignment?: StoredAssignment,
  decks: StoredDeck[] = [],
  challengeCompletions: PublicChallengeCompletion[] = [],
): PublicParticipant {
  return {
    id: row.id,
    displayName: row.displayName,
    status: row.status,
    isBot: row.isBot,
    tableLabel: assignment?.tableLabel,
    readyAt: row.readyAt?.toISOString(),
    limitedQueueMode: row.limitedQueueMode ?? undefined,
    limitedQueuedAt: row.limitedQueuedAt?.toISOString(),
    decks: decks.map((deck) => ({
      id: deck.id,
      name: deck.name ?? undefined,
      poolId: deck.poolId,
      preference: deck.preference,
      commanders: deck.commanders,
    })),
    assignedPoolId: assignment?.poolId,
    assignedDeckName: assignment?.deckName,
    assignedCommanders: assignment?.commanders ?? [],
    trackerUsed: assignment?.trackerUsed ?? undefined,
    flexCredits: row.flexCredits ?? 0,
    challengePoints: challengeCompletions.reduce(
      (sum, completion) => sum + completion.points,
      0,
    ),
    challengeCompletions,
    revealedTreacheryIdentity:
      assignment?.treacheryUnveiledAt &&
      assignment.treacheryIdentityId !== undefined
        ? publicTreacheryIdentity(assignment.treacheryIdentityId)
        : undefined,
  };
}

function requireTreacheryIdentity(id: number) {
  const identity = treacheryIdentityById(id);
  if (!identity) {
    throw new Error(`Unknown Treachery identity #${String(id)}.`);
  }
  return identity;
}

function publicTreacheryIdentity(id: number) {
  const { name, role, image } = requireTreacheryIdentity(id);
  return { id, name, role, image };
}

function toPublicTable(
  row: StoredTable,
  seatedNames: string[],
  podStatus?: 'formed' | 'playing',
  poolId?: string,
  trackerUsed?: boolean,
  playingStartedAt?: string,
  gameId?: string,
): PublicTable {
  return {
    id: row.id,
    ...(gameId ? { gameId } : {}),
    ...(row.area ? { area: row.area } : {}),
    label: row.label,
    sortOrder: row.sortOrder,
    status: row.status,
    seatedNames,
    podStatus,
    trackerUsed,
    poolId,
    ...(playingStartedAt ? { playingStartedAt } : {}),
  };
}

function playingStartedAtForTable(
  tableId: string,
  assignments: StoredAssignment[],
): string | undefined {
  const row = assignments.find((assignment) => assignment.tableId === tableId);
  if (!row || row.podStatus !== 'playing') {
    return undefined;
  }
  const started = row.podPlayingStartedAt ?? row.podCreatedAt;
  return started?.toISOString();
}

function buildGameDurationHint(
  games: StoredCompletedGame[],
  gameMode: GameMode,
) {
  const durations = games
    .map((game) => game.durationSeconds)
    .filter((duration): duration is number => duration !== null);
  return typicalGameDurationSeconds(durations, gameMode);
}

function podStatusForTable(
  tableId: string,
  assignments: StoredAssignment[],
): 'formed' | 'playing' | undefined {
  return assignments.find((row) => row.tableId === tableId)?.podStatus;
}

function assignmentMap(
  assignments: StoredAssignment[],
): Map<string, StoredAssignment> {
  return new Map(assignments.map((row) => [row.participantId, row]));
}

function decksMap(decks: StoredDeck[]): Map<string, StoredDeck[]> {
  const byParticipant = new Map<string, StoredDeck[]>();
  for (const deck of decks) {
    const list = byParticipant.get(deck.participantId) ?? [];
    list.push(deck);
    byParticipant.set(deck.participantId, list);
  }
  return byParticipant;
}

function poolIdForTable(
  tableId: string,
  assignments: StoredAssignment[],
): string | undefined {
  return assignments.find((row) => row.tableId === tableId)?.poolId;
}

function trackerUsedForTable(
  tableId: string,
  assignments: StoredAssignment[],
): boolean | undefined {
  return assignments.find((row) => row.tableId === tableId)?.trackerUsed ?? undefined;
}

function majorityPreferredPool(
  decks: StoredDeck[],
  readyHumanIds: Set<string>,
): string | undefined {
  const counts = new Map<string, number>();
  for (const deck of decks) {
    if (deck.preference !== 'preferred' || !readyHumanIds.has(deck.participantId)) {
      continue;
    }
    counts.set(deck.poolId, (counts.get(deck.poolId) ?? 0) + 1);
  }
  let best: string | undefined;
  let bestCount = 0;
  for (const [poolId, count] of counts) {
    if (count > bestCount) {
      best = poolId;
      bestCount = count;
    }
  }
  return best;
}

function seatedNamesForTable(
  tableId: string,
  assignments: StoredAssignment[],
  people: StoredParticipant[],
): string[] {
  const names = new Map(people.map((row) => [row.id, row.displayName]));
  return assignments
    .filter((row) => row.tableId === tableId)
    .map((row) => names.get(row.participantId))
    .filter((name): name is string => Boolean(name));
}

function compareReadyOrder(
  left: StoredParticipant,
  right: StoredParticipant,
): number {
  const leftReady = left.readyAt?.getTime() ?? left.createdAt.getTime();
  const rightReady = right.readyAt?.getTime() ?? right.createdAt.getTime();
  if (leftReady !== rightReady) {
    return leftReady - rightReady;
  }
  return left.createdAt.getTime() - right.createdAt.getTime();
}

function resolveTableLabels(
  input: AddTablesInput,
  existingCount: number,
): string[] {
  if (input.labels && input.labels.length > 0) {
    return input.labels.map(assertTableLabel);
  }
  const count = assertTableCount(input.count ?? 0);
  return Array.from(
    { length: count },
    (_, index) => `Table ${existingCount + index + 1}`,
  );
}

function privatePackId(eventId: string): string {
  return `evt-${eventId.replaceAll('-', '').slice(0, 16)}`;
}

function latestSharedGame(
  games: StoredCompletedGame[],
  reporterId: string,
  targetId: string,
): StoredCompletedGame | undefined {
  return games.find(
    (game) =>
      game.memberIds.includes(reporterId) && game.memberIds.includes(targetId),
  );
}

function clampRating(value: number): PodRating {
  if (value <= 1) {
    return 1;
  }
  if (value === 2) {
    return 2;
  }
  if (value === 3) {
    return 3;
  }
  return 4;
}

export function parseTournamentFormat(
  value: unknown,
): TournamentFormat | undefined {
  if (value === 'single-elimination' || value === 'swiss') {
    return value;
  }
  return undefined;
}

export function parseTournamentOptions(value: unknown): TournamentOptions {
  if (!value || typeof value !== 'object') {
    return {};
  }
  const raw = value as Record<string, unknown>;
  const options: TournamentOptions = {};
  if (typeof raw.matchSize === 'number') {
    options.matchSize = raw.matchSize;
  }
  if (raw.defaultBestOf === 1 || raw.defaultBestOf === 3 || raw.defaultBestOf === 5) {
    options.defaultBestOf = raw.defaultBestOf;
  }
  if (raw.finalBestOf === 1 || raw.finalBestOf === 3 || raw.finalBestOf === 5) {
    options.finalBestOf = raw.finalBestOf;
  }
  if (typeof raw.swissRounds === 'number') {
    options.swissRounds = raw.swissRounds;
  }
  return options;
}
