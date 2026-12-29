import type { AccountPatch, GuestClaim } from './event-store.js';
import { randomUUID } from 'node:crypto';
import type {
  ChallengePack,
  GuestIdentityVerification,
  ProductEventName,
} from '@podyguard/shared';
import {
  GuestProfileNotFoundError,
  JoinCodeConflictError,
  LimitedPersistenceConflictError,
  PlaygroupNotFoundError,
  PodNotFoundError,
  SavedDeckNotFoundError,
  TableNotFoundError,
  type EventStore,
  type EventCreationClaim,
  type CompletePodInput,
  type NewStoredEvent,
  type NewStoredParticipant,
  type NewStoredDeck,
  type NewStoredChallengeCompletion,
  type NewStoredPod,
  type NewStoredTable,
  type NewStoredLimitedSession,
  type NewStoredLimitedRound,
  type NewStoredSavedDeckProfile,
  type LimitedRoundPatch,
  type LimitedSessionPhasePatch,
  type FinalizeLimitedMatchResultInput,
  type LimitedMatchProgressInput,
  limitedResultIsCurrent,
  type StoredAssignment,
  type StoredAuthChallenge,
  type StoredCompletedGame,
  type StoredDeck,
  type StoredChallengeCompletion,
  type StoredEvent,
  type StoredGameRecord,
  type StoredGuestProfile,
  type StoredParticipant,
  type StoredPlaygroup,
  type StoredPod,
  type StoredSavedDeckProfile,
  type StoredTable,
  type StoredTableReservation,
  type StoredTreacheryAssignment,
  type StoredLimitedSession,
  type StoredLimitedRound,
  type StoredLimitedMatch,
  type StoredLimitedParticipant,
  type StoredLimitedResultAudit,
  type StoredUserAccount,
  type UpsertStoredGameRecordInput,
} from './event-store.js';
import {
  TableConflictError,
  tableConflictMessage,
} from './table-authority.js';

export class MemoryEventStore implements EventStore {
  // Match the database's serialization of concurrent creation attempts in memory.
  private creationTail: Promise<void> = Promise.resolve();
  creationTransaction<T>(work: () => Promise<T>): Promise<T> {
    const next = this.creationTail.then(work);
    this.creationTail = next.then(() => undefined, () => undefined);
    return next;
  }
  private completingPods = new Set<string>();
  private readonly events = new Map<string, StoredEvent>();
  private readonly creationKeys = new Map<string, EventCreationClaim>();
  private readonly byJoinCode = new Map<string, string>();
  private readonly participants = new Map<string, StoredParticipant[]>();
  private readonly tables = new Map<string, StoredTable[]>();
  private readonly pods = new Map<string, StoredPod[]>();
  private readonly assignments = new Map<string, StoredAssignment[]>();
  private readonly decks = new Map<string, StoredDeck[]>();
  private readonly history = new Map<string, string[][]>();
  private readonly challengeCompletions = new Map<
    string,
    StoredChallengeCompletion[]
  >();
  private readonly packVersions = new Map<string, ChallengePack[]>();
  private readonly productEvents = new Map<
    string,
    Array<{ name: ProductEventName }>
  >();
  private readonly limitedSessions = new Map<string, StoredLimitedSession>();
  private readonly limitedResultAudits = new Map<
    string,
    StoredLimitedResultAudit[]
  >();
  private readonly tableReservations = new Map<string, StoredTableReservation>();
  private readonly userAccounts = new Map<string, StoredUserAccount>();
  private readonly authChallenges = new Map<string, StoredAuthChallenge>();
  private readonly playgroups = new Map<string, StoredPlaygroup>();
  private readonly guestProfiles = new Map<string, StoredGuestProfile>();
  private readonly savedDeckProfiles = new Map<string, StoredSavedDeckProfile>();
  private readonly historyRemovals = new Map<string, Set<string>>();
  private readonly gameRecords = new Map<string, StoredGameRecord>();

  async insertEvent(input: NewStoredEvent): Promise<StoredEvent> {
    if (this.byJoinCode.has(input.joinCode)) {
      throw new JoinCodeConflictError();
    }
    const event: StoredEvent = {
      id: randomUUID(),
      name: input.name,
      joinCode: input.joinCode,
      status: 'open',
      gameMode: input.gameMode ?? 'commander',
      rulesFormat: input.rulesFormat ?? 'commander',
      hostCredentialHash: input.hostCredentialHash,
      allowThreePods: input.allowThreePods !== false,
      allowFivePods: Boolean(input.allowFivePods),
      preferredPodSize: input.preferredPodSize ?? 4,
      tournamentFormat: input.tournamentFormat ?? null,
      tournamentState: input.tournamentState ?? null,
      gameNightId: input.gameNightId ?? null,
      pregameAgreement: input.pregameAgreement ?? {},
      limitedModeConfigs: input.limitedModeConfigs ?? [],
      operationMode: input.operationMode ?? 'ROLLING',
      roundState: input.roundState ?? null,
      expiresAt: input.expiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
      challengePackId: 'classic-commander-v1',
      challengePackVersion: 1,
      ownerUserId: input.ownerUserId ?? null,
      playgroupId: input.playgroupId ?? null,
      showReturningPlayerSuggestions:
        input.showReturningPlayerSuggestions !== false,
      guestIdentityVerification: input.guestIdentityVerification ?? 'NONE',
      createdAt: input.createdAt ?? new Date(),
    };
    this.events.set(event.id, event);
    this.byJoinCode.set(event.joinCode, event.id);
    this.participants.set(event.id, []);
    this.tables.set(event.id, []);
    this.pods.set(event.id, []);
    this.assignments.set(event.id, []);
    this.history.set(event.id, []);
    this.challengeCompletions.set(event.id, []);
    this.packVersions.set(event.id, []);
    this.productEvents.set(event.id, []);
    return event;
  }

  async claimEventCreation(keyHash: string, fingerprint: string): Promise<EventCreationClaim> {
    const existing = this.creationKeys.get(keyHash);
    if (existing) return existing;
    const claim = { fingerprint, eventId: null };
    this.creationKeys.set(keyHash, claim);
    return claim;
  }

  async completeEventCreation(keyHash: string, eventId: string): Promise<void> {
    const claim = this.creationKeys.get(keyHash);
    if (claim) claim.eventId = eventId;
  }

  async findEventByJoinCode(joinCode: string): Promise<StoredEvent | undefined> {
    const id = this.byJoinCode.get(joinCode);
    return id ? this.events.get(id) : undefined;
  }

  async findEventById(id: string): Promise<StoredEvent | undefined> {
    return this.events.get(id);
  }

  async insertParticipant(
    input: NewStoredParticipant,
  ): Promise<StoredParticipant> {
    const participant: StoredParticipant = {
      id: randomUUID(),
      eventId: input.eventId,
      displayName: input.displayName,
      isBot: input.isBot ?? false,
      status: input.status ?? 'joined',
      readyAt: input.readyAt ?? null,
      limitedQueueMode: null,
      limitedQueuedAt: null,
      tablePreference: 'none',
      lockedTableId: null,
      preferredTableId: null,
      userAccountId: input.userAccountId ?? null,
      guestProfileId: input.guestProfileId ?? null,
      savedDeckProfileId: input.savedDeckProfileId ?? null,
      flexCredits: 0,
      createdAt: new Date(),
    };
    const list = this.participants.get(input.eventId) ?? [];
    list.push(participant);
    this.participants.set(input.eventId, list);
    return participant;
  }

  async findParticipantById(id: string): Promise<StoredParticipant | undefined> {
    for (const list of this.participants.values()) {
      const found = list.find((row) => row.id === id);
      if (found) {
        return found;
      }
    }
    return undefined;
  }

  async listParticipants(eventId: string): Promise<StoredParticipant[]> {
    return [...(this.participants.get(eventId) ?? [])];
  }

  async updateParticipant(
    id: string,
    patch: {
      status: StoredParticipant['status'];
      readyAt: Date | null;
      flexCredits?: number;
      limitedQueueMode?: StoredParticipant['limitedQueueMode'];
      limitedQueuedAt?: Date | null;
      tablePreference?: StoredParticipant['tablePreference'];
      lockedTableId?: string | null;
      preferredTableId?: string | null;
      userAccountId?: string | null;
      guestProfileId?: string | null;
      savedDeckProfileId?: string | null;
    },
  ): Promise<StoredParticipant> {
    const existing = await this.findParticipantById(id);
    if (!existing) {
      throw new Error('Participant not found.');
    }
    existing.status = patch.status;
    existing.readyAt = patch.readyAt;
    if (patch.flexCredits !== undefined) {
      existing.flexCredits = patch.flexCredits;
    }
    if (patch.limitedQueueMode !== undefined) {
      existing.limitedQueueMode = patch.limitedQueueMode;
    }
    if (patch.limitedQueuedAt !== undefined) {
      existing.limitedQueuedAt = patch.limitedQueuedAt;
    }
    if (patch.tablePreference !== undefined) {
      existing.tablePreference = patch.tablePreference;
    }
    if (patch.lockedTableId !== undefined) {
      existing.lockedTableId = patch.lockedTableId;
    }
    if (patch.preferredTableId !== undefined) {
      existing.preferredTableId = patch.preferredTableId;
    }
    if (patch.userAccountId !== undefined) {
      existing.userAccountId = patch.userAccountId;
    }
    if (patch.guestProfileId !== undefined) {
      existing.guestProfileId = patch.guestProfileId;
    }
    if (patch.savedDeckProfileId !== undefined) {
      existing.savedDeckProfileId = patch.savedDeckProfileId;
    }
    return existing;
  }

  async insertTable(input: NewStoredTable): Promise<StoredTable> {
    const table: StoredTable = {
      area: input.area,
      id: randomUUID(),
      eventId: input.eventId,
      label: input.label,
      sortOrder: input.sortOrder,
      status: 'free',
      createdAt: new Date(),
    };
    const list = this.tables.get(input.eventId) ?? [];
    list.push(table);
    this.tables.set(input.eventId, list);
    return table;
  }

  async listTables(eventId: string): Promise<StoredTable[]> {
    return [...(this.tables.get(eventId) ?? [])].sort(
      (left, right) => left.sortOrder - right.sortOrder,
    );
  }

  async findTableById(id: string): Promise<StoredTable | undefined> {
    for (const list of this.tables.values()) {
      const found = list.find((row) => row.id === id);
      if (found) {
        return found;
      }
    }
    return undefined;
  }

  async updateTableStatus(
    id: string,
    status: StoredTable['status'],
  ): Promise<StoredTable> {
    const table = await this.findTableById(id);
    if (!table) {
      throw new TableNotFoundError();
    }
    table.status = status;
    return table;
  }

  async createPod(input: NewStoredPod): Promise<StoredPod> {
    const table = await this.findTableById(input.tableId);
    if (!table || table.eventId !== input.eventId) {
      throw new TableNotFoundError();
    }
    if (table.area && input.seats.length > table.area.seats) {
      throw new LimitedPersistenceConflictError('This game does not fit in the selected table part.');
    }
    if (table.status !== 'free' || this.tableReservations.has(table.id)) {
      throw new LimitedPersistenceConflictError(
        'The requested physical table is not available.',
      );
    }
    const names: string[] = [];
    const memberIds: string[] = [];
    const now = Date.now();
    const seats = [];
    for (const seat of input.seats) {
      const participant = await this.findParticipantById(seat.participantId);
      if (!participant || participant.eventId !== input.eventId) {
        throw new Error('Participant not found.');
      }
      const assigned = (this.assignments.get(input.eventId) ?? []).some(
        (row) => row.participantId === seat.participantId,
      );
      if (assigned) {
        throw new Error('Participant is already seated in a pod.');
      }
      participant.status = 'matched';
      names.push(participant.displayName);
      memberIds.push(participant.id);
      seats.push({
        participantId: participant.id,
        waitSeconds: participant.readyAt
          ? Math.max(0, Math.round((now - participant.readyAt.getTime()) / 1000))
          : 0,
        assignedPoolId: seat.assignedPoolId,
      });
    }
    table.status = 'occupied';
    const createdAt = new Date();
    const pod: StoredPod = {
      id: randomUUID(),
      eventId: input.eventId,
      tableId: table.id,
      tableLabel: table.label,
      playerNames: names,
      status: 'formed',
      poolId: input.poolId,
      memberIds,
      trackerUsed: null,
      tournamentMatchId: input.tournamentMatchId ?? null,
      createdAt,
      winnerParticipantId: null,
      durationSeconds: null,
      completedAt: null,
      rating: null,
      seats,
    };
    this.tableReservations.set(table.id, {
      id: randomUUID(),
      eventId: input.eventId,
      tableId: table.id,
      ownerType: 'POD',
      ownerId: pod.id,
      purpose: 'PLAY',
      createdAt,
    });
    const pods = this.pods.get(input.eventId) ?? [];
    pods.push(pod);
    this.pods.set(input.eventId, pods);
    const assignments = this.assignments.get(input.eventId) ?? [];
    for (const seat of input.seats) {
      const deck = this.findDeck(seat.deckId);
      assignments.push({
        podId: pod.id,
        participantId: seat.participantId,
        tableId: table.id,
        tableLabel: table.label,
        podStatus: 'formed',
        trackerUsed: null,
        poolId: seat.assignedPoolId,
        deckName: deck?.name ?? undefined,
        commanders: deck?.commanders ?? [],
        treacheryRole: seat.treacheryRole,
        treacheryIdentityId: seat.treacheryIdentityId,
        treacheryUnveiledAt:
          seat.treacheryRole === 'leader' ? new Date() : undefined,
      });
    }
    this.assignments.set(input.eventId, assignments);
    return pod;
  }

  async listAssignments(eventId: string): Promise<StoredAssignment[]> {
    const pods = new Map(
      (this.pods.get(eventId) ?? []).map((pod) => [pod.id, pod]),
    );
    return (this.assignments.get(eventId) ?? []).map((assignment) => {
      const pod = pods.get(assignment.podId);
      return {
        ...assignment,
        podPlayingStartedAt: pod?.playingStartedAt ?? null,
        podCreatedAt: pod?.createdAt,
      };
    });
  }

  async findActiveTreacheryAssignment(
    eventId: string,
    participantId: string,
  ): Promise<StoredTreacheryAssignment | undefined> {
    const assignment = (this.assignments.get(eventId) ?? []).find(
      (row) => row.participantId === participantId && row.treacheryRole,
    );
    if (
      !assignment?.treacheryRole ||
      assignment.treacheryIdentityId === undefined
    ) {
      return undefined;
    }
    return {
      podId: assignment.podId,
      participantId,
      role: assignment.treacheryRole,
      identityId: assignment.treacheryIdentityId,
      unveiledAt: assignment.treacheryUnveiledAt,
      podStatus: assignment.podStatus,
    };
  }

  async unveilTreacheryIdentity(
    podId: string,
    participantId: string,
  ): Promise<StoredTreacheryAssignment> {
    const assignment = [...this.assignments.values()]
      .flat()
      .find(
        (row) =>
          row.podId === podId &&
          row.participantId === participantId &&
          row.treacheryRole &&
          row.treacheryIdentityId !== undefined,
      );
    if (
      !assignment?.treacheryRole ||
      assignment.treacheryIdentityId === undefined
    ) {
      throw new PodNotFoundError();
    }
    assignment.treacheryUnveiledAt ??= new Date();
    return {
      podId,
      participantId,
      role: assignment.treacheryRole,
      identityId: assignment.treacheryIdentityId,
      unveiledAt: assignment.treacheryUnveiledAt,
      podStatus: assignment.podStatus,
    };
  }

  async listDecks(eventId: string): Promise<StoredDeck[]> {
    const people = this.participants.get(eventId) ?? [];
    return people.flatMap((row) => this.decks.get(row.id) ?? []);
  }

  async replaceDecks(
    participantId: string,
    decks: NewStoredDeck[],
  ): Promise<StoredDeck[]> {
    const stored = decks.map((row) => ({
      id: randomUUID(),
      participantId: row.participantId,
      name: row.name,
      poolId: row.poolId,
      preference: row.preference,
      commanders: row.commanders,
    }));
    this.decks.set(participantId, stored);
    return stored;
  }

  async listMatchHistory(eventId: string): Promise<string[][]> {
    return [...(this.history.get(eventId) ?? [])].map((group) => [...group]);
  }

  async listChallengeCompletions(
    eventId: string,
  ): Promise<StoredChallengeCompletion[]> {
    return [...(this.challengeCompletions.get(eventId) ?? [])];
  }

  async insertChallengeCompletion(
    input: NewStoredChallengeCompletion,
  ): Promise<{ completion: StoredChallengeCompletion; created: boolean }> {
    const rows = this.challengeCompletions.get(input.eventId) ?? [];
    const existing = rows.find(
      (row) =>
        row.participantId === input.participantId &&
        row.challengeId === input.challengeId &&
        row.scopeKey === input.scopeKey,
    );
    if (existing) {
      return { completion: existing, created: false };
    }
    const completion: StoredChallengeCompletion = {
      ...input,
      id: randomUUID(),
      completedAt: new Date().toISOString(),
    };
    rows.push(completion);
    this.challengeCompletions.set(input.eventId, rows);
    return { completion, created: true };
  }

  async findActivePodByTableId(
    eventId: string,
    tableId: string,
  ): Promise<StoredPod | undefined> {
    return (this.pods.get(eventId) ?? []).find(
      (pod) =>
        pod.tableId === tableId &&
        (pod.status === 'formed' || pod.status === 'playing'),
    );
  }

  async startPod(podId: string): Promise<StoredPod> {
    const pod = this.findPod(podId);
    if (!pod || (pod.status !== 'formed' && pod.status !== 'playing')) {
      throw new PodNotFoundError();
    }
    if (pod.status === 'formed') {
      pod.playingStartedAt = new Date();
    }
    pod.status = 'playing';
    for (const assignment of this.assignments.get(pod.eventId) ?? []) {
      if (assignment.podId !== pod.id) {
        continue;
      }
      assignment.podStatus = 'playing';
      const participant = await this.findParticipantById(assignment.participantId);
      if (participant) {
        participant.status = 'playing';
      }
    }
    return pod;
  }

  async setPodTrackerUsed(
    podId: string,
    trackerUsed: boolean,
  ): Promise<StoredPod> {
    const pod = this.findPod(podId);
    if (!pod || (pod.status !== 'formed' && pod.status !== 'playing')) {
      throw new PodNotFoundError();
    }
    pod.trackerUsed = trackerUsed;
    for (const assignment of this.assignments.get(pod.eventId) ?? []) {
      if (assignment.podId === pod.id) {
        assignment.trackerUsed = trackerUsed;
      }
    }
    return pod;
  }

  async completePod(
    podId: string,
    result: CompletePodInput = {},
  ): Promise<StoredPod> {
    if (this.completingPods.has(podId)) throw new PodNotFoundError();
    this.completingPods.add(podId);
    try {
      const pod = this.findPod(podId);
      if (!pod || (pod.status !== 'formed' && pod.status !== 'playing')) {
        throw new PodNotFoundError();
      }
      const assignments = this.assignments.get(pod.eventId) ?? [];
      const memberIds = assignments
        .filter((row) => row.podId === pod.id)
        .map((row) => row.participantId);
      const groups = this.history.get(pod.eventId) ?? [];
      groups.push(memberIds);
      this.history.set(pod.eventId, groups);
      for (const assignment of assignments.filter((row) => row.podId === pod.id)) {
        const participant = await this.findParticipantById(assignment.participantId);
        if (!participant) {
          continue;
        }
        participant.status = result.requeue === false ? 'joined' : 'ready';
        participant.readyAt = result.requeue === false ? null : new Date();
      }
      this.assignments.set(
        pod.eventId,
        assignments.filter((row) => row.podId !== pod.id),
      );
      const released = await this.releaseTableIfOwned({
        tableId: pod.tableId,
        ownerType: 'POD',
        ownerId: pod.id,
      });
      if (!released) {
        const table = await this.findTableById(pod.tableId);
        if (table && !this.tableReservations.has(table.id)) {
          table.status = 'free';
        }
      }
      pod.status = 'completed';
      pod.playerNames = [];
      pod.winnerParticipantId = result.winnerParticipantId ?? null;
      pod.durationSeconds = result.durationSeconds ?? null;
      pod.completedAt = new Date();
      return pod;
    } finally {
      this.completingPods.delete(podId);
    }
  }

  async cancelPod(podId: string): Promise<StoredPod> {
    const pod = this.findPod(podId);
    if (!pod || (pod.status !== 'formed' && pod.status !== 'playing')) {
      throw new PodNotFoundError();
    }
    const assignments = this.assignments.get(pod.eventId) ?? [];
    const now = new Date();
    for (const assignment of assignments.filter((row) => row.podId === pod.id)) {
      const participant = await this.findParticipantById(assignment.participantId);
      if (!participant) {
        continue;
      }
      participant.status = 'ready';
      participant.readyAt = now;
    }
    this.assignments.set(
      pod.eventId,
      assignments.filter((row) => row.podId !== pod.id),
    );
    const released = await this.releaseTableIfOwned({
      tableId: pod.tableId,
      ownerType: 'POD',
      ownerId: pod.id,
    });
    if (!released) {
      const table = await this.findTableById(pod.tableId);
      if (table && !this.tableReservations.has(table.id)) {
        table.status = 'free';
      }
    }
    pod.status = 'cancelled';
    pod.playerNames = [];
    return pod;
  }

  async listCompletedGames(eventId: string): Promise<StoredCompletedGame[]> {
    return (this.pods.get(eventId) ?? [])
      .filter((pod) => pod.status === 'completed')
      .sort(
        (left, right) =>
          (right.completedAt?.getTime() ?? 0) - (left.completedAt?.getTime() ?? 0),
      )
      .map((pod) => toCompletedGame(pod));
  }

  async setPodRating(
    podId: string,
    rating: number,
  ): Promise<StoredCompletedGame> {
    const pod = this.findPod(podId);
    if (!pod || pod.status !== 'completed') {
      throw new PodNotFoundError();
    }
    if (pod.rating != null) {
      return toCompletedGame(pod);
    }
    pod.rating = rating;
    return toCompletedGame(pod);
  }

  async findChallengePack(
    eventId: string,
    packId: string,
    version: number,
  ): Promise<ChallengePack | undefined> {
    return (this.packVersions.get(eventId) ?? []).find(
      (pack) => pack.id === packId && pack.version === version,
    );
  }

  async insertChallengePackVersion(
    eventId: string,
    pack: ChallengePack,
  ): Promise<ChallengePack> {
    const rows = this.packVersions.get(eventId) ?? [];
    rows.push(pack);
    this.packVersions.set(eventId, rows);
    return pack;
  }

  async insertProductEvent(
    eventId: string,
    name: ProductEventName,
  ): Promise<void> {
    const rows = this.productEvents.get(eventId) ?? [];
    rows.push({ name });
    this.productEvents.set(eventId, rows);
  }

  async updateEvent(
    id: string,
    patch: {
      status?: StoredEvent['status'];
      allowThreePods?: boolean;
      allowFivePods?: boolean;
      preferredPodSize?: number;
      expiresAt?: Date;
      challengePackId?: string;
      challengePackVersion?: number;
      tournamentState?: StoredEvent['tournamentState'];
      operationMode?: StoredEvent['operationMode'];
      roundState?: StoredEvent['roundState'];
      playgroupId?: string | null;
      showReturningPlayerSuggestions?: boolean;
      guestIdentityVerification?: GuestIdentityVerification;
    },
  ): Promise<StoredEvent> {
    const event = this.events.get(id);
    if (!event) {
      throw new Error('Event not found.');
    }
    if (patch.status !== undefined) {
      event.status = patch.status;
    }
    if (patch.allowThreePods !== undefined) {
      event.allowThreePods = patch.allowThreePods;
    }
    if (patch.allowFivePods !== undefined) {
      event.allowFivePods = patch.allowFivePods;
    }
    if (patch.preferredPodSize !== undefined) {
      event.preferredPodSize = patch.preferredPodSize;
    }
    if (patch.expiresAt !== undefined) {
      event.expiresAt = patch.expiresAt;
    }
    if (patch.challengePackId !== undefined) {
      event.challengePackId = patch.challengePackId;
    }
    if (patch.challengePackVersion !== undefined) {
      event.challengePackVersion = patch.challengePackVersion;
    }
    if (patch.tournamentState !== undefined) {
      event.tournamentState = patch.tournamentState;
    }
    if (patch.operationMode !== undefined) {
      event.operationMode = patch.operationMode;
    }
    if (patch.roundState !== undefined) {
      event.roundState = patch.roundState;
    }
    if (patch.playgroupId !== undefined) {
      event.playgroupId = patch.playgroupId;
    }
    if (patch.showReturningPlayerSuggestions !== undefined) {
      event.showReturningPlayerSuggestions =
        patch.showReturningPlayerSuggestions;
    }
    if (patch.guestIdentityVerification !== undefined) {
      event.guestIdentityVerification = patch.guestIdentityVerification;
    }
    return event;
  }

  async createLimitedSession(
    input: NewStoredLimitedSession,
  ): Promise<StoredLimitedSession> {
    if (!this.events.has(input.eventId)) {
      throw new Error('Event not found.');
    }
    const participantIds = input.participants.map((row) => row.participantId);
    assertUnique(participantIds, 'Limited session participant');
    if (
      [...this.limitedSessions.values()].some(
        (session) =>
          !['COMPLETED', 'CANCELLED'].includes(session.status) &&
          session.participants.some(
            (participant) =>
              participant.status !== 'DROPPED' &&
              participantIds.includes(participant.participantId),
          ),
      )
    ) {
      throw new LimitedPersistenceConflictError(
        'A participant is already assigned to active Limited play.',
      );
    }
    const seats = input.participants
      .map((row) => row.draftSeat)
      .filter((seat): seat is number => seat !== undefined);
    assertUnique(seats, 'Limited draft seat');
    const draftTableIds = input.draftTableIds ?? [];
    assertUnique(draftTableIds, 'Limited draft table');
    for (const participantId of participantIds) {
      const participant = await this.findParticipantById(participantId);
      if (!participant || participant.eventId !== input.eventId) {
        throw new Error('Limited participant does not belong to the event.');
      }
    }
    for (const tableId of draftTableIds) {
      const table = await this.findTableById(tableId);
      if (!table || table.eventId !== input.eventId) {
        throw new TableNotFoundError();
      }
      if (table.status !== 'free') {
        throw new LimitedPersistenceConflictError(
          'A requested physical table is not available.',
        );
      }
      if (this.tableReservations.has(tableId)) {
        throw new LimitedPersistenceConflictError(
          'A requested physical table is already reserved.',
        );
      }
    }
    const id = randomUUID();
    const createdAt = input.createdAt ?? new Date();
    const session: StoredLimitedSession = {
      id,
      eventId: input.eventId,
      mode: input.mode,
      status: 'FORMING',
      label: input.label,
      participants: input.participants.map((row) => {
        const participant = (this.participants.get(input.eventId) ?? []).find(
          (person) => person.id === row.participantId,
        )!;
        return {
          participantId: row.participantId,
          displayName: participant.displayName,
          status: row.status ?? 'ASSIGNED',
          draftSeat: row.draftSeat ?? null,
          seatedConfirmed: false,
          joinedAt: row.queuedAt ?? createdAt,
          assignedAt: createdAt,
          droppedAt: null,
        };
      }),
      rounds: [],
      matchStructure: input.matchStructure,
      pairingPolicy: input.pairingPolicy,
      preferredCohortSize: input.preferredCohortSize ?? null,
      minCohortSize: input.minCohortSize,
      maxCohortSize: input.maxCohortSize ?? null,
      allowUndersizedLaunch: input.allowUndersizedLaunch ?? false,
      currentRound: null,
      totalRounds: input.totalRounds,
      draftTableIds: [...draftTableIds],
      phaseAcks: [],
      seatLayout: 'square',
      timer: null,
      createdAt,
      startedAt: null,
      completedAt: null,
    };
    this.limitedSessions.set(id, session);
    for (const tableId of draftTableIds) {
      this.tableReservations.set(tableId, {
        id: randomUUID(),
        eventId: input.eventId,
        tableId,
        ownerType: 'LIMITED_SESSION',
        ownerId: id,
        purpose: 'DRAFT',
        createdAt,
      });
      const table = await this.findTableById(tableId);
      if (table) table.status = 'occupied';
    }
    for (const participantId of participantIds) {
      const participant = await this.findParticipantById(participantId);
      if (participant) {
        participant.status = 'matched';
        participant.readyAt = null;
        participant.limitedQueueMode = null;
        participant.limitedQueuedAt = null;
      }
    }
    return session;
  }

  async findLimitedSessionById(
    id: string,
  ): Promise<StoredLimitedSession | undefined> {
    return this.limitedSessions.get(id);
  }

  async listLimitedSessions(eventId: string): Promise<StoredLimitedSession[]> {
    return [...this.limitedSessions.values()]
      .filter((session) => session.eventId === eventId)
      .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
  }

  async findLimitedDeckSessionsByMatch(matchIds: readonly string[]) {
    const ids = new Set(matchIds);
    const found = new Map<string, import('@podyguard/shared').LimitedDeckSession>();
    if (ids.size === 0) return found;

    for (const session of this.limitedSessions.values()) {
      const event = this.events.get(session.eventId);
      if (!event) continue;
      for (const round of session.rounds) {
        for (const match of round.matches) {
          if (ids.has(match.id)) {
            found.set(match.id, {
              sessionId: session.id,
              mode: session.mode,
              sessionLabel: session.label,
              eventName: event.name,
            });
          }
        }
      }
    }
    return found;
  }

  async replaceLimitedSessionRoster(
    id: string,
    input: Array<{ participantId: string; draftSeat?: number }>,
  ): Promise<StoredLimitedSession> {
    const session = this.requireLimitedSession(id);
    if (session.status !== 'FORMING') {
      throw new LimitedPersistenceConflictError(
        'Only a forming Limited session can change its roster.',
      );
    }
    const participantIds = input.map((row) => row.participantId);
    assertUnique(participantIds, 'Limited session participant');
    assertUnique(
      input
        .map((row) => row.draftSeat)
        .filter((seat): seat is number => seat !== undefined),
      'Limited draft seat',
    );
    const people = await Promise.all(
      participantIds.map((participantId) => this.findParticipantById(participantId)),
    );
    if (
      people.some(
        (participant) => !participant || participant.eventId !== session.eventId,
      )
    ) {
      throw new Error('Limited participant does not belong to the event.');
    }
    if (
      [...this.limitedSessions.values()].some(
        (other) =>
          other.id !== id &&
          !['COMPLETED', 'CANCELLED'].includes(other.status) &&
          other.participants.some(
            (participant) =>
              participant.status !== 'DROPPED' &&
              participantIds.includes(participant.participantId),
          ),
      )
    ) {
      throw new LimitedPersistenceConflictError(
        'A participant is already assigned to active Limited play.',
      );
    }
    const previous = new Map(
      session.participants.map((participant) => [
        participant.participantId,
        participant,
      ]),
    );
    const nextIds = new Set(participantIds);
    const now = new Date();
    for (const participant of session.participants) {
      if (nextIds.has(participant.participantId)) continue;
      const person = await this.findParticipantById(participant.participantId);
      if (person) {
        person.status = 'joined';
        person.limitedQueueMode = session.mode;
        person.limitedQueuedAt = now;
      }
    }
    session.participants = input.map((row, index) => {
      const person = people[index]!;
      const existing = previous.get(row.participantId);
      person.status = 'matched';
      person.readyAt = null;
      person.limitedQueueMode = null;
      person.limitedQueuedAt = null;
      return {
        participantId: row.participantId,
        displayName: person.displayName,
        status: 'ASSIGNED',
        draftSeat: row.draftSeat ?? null,
        seatedConfirmed: false,
        joinedAt: existing?.joinedAt ?? now,
        assignedAt: now,
        droppedAt: null,
      };
    });
    return session;
  }

  async replaceLimitedDraftTables(
    id: string,
    tableIds: string[],
  ): Promise<StoredLimitedSession> {
    const session = this.requireLimitedSession(id);
    if (session.status !== 'FORMING') {
      throw new LimitedPersistenceConflictError(
        'Only a forming Limited session can change draft tables.',
      );
    }
    assertUnique(tableIds, 'Limited draft table');
    for (const tableId of tableIds) {
      const table = await this.findTableById(tableId);
      const reservation = this.tableReservations.get(tableId);
      const isOwnReservation =
        reservation?.ownerType === 'LIMITED_SESSION' &&
        reservation.ownerId === id;
      if (!table || table.eventId !== session.eventId) {
        throw new TableNotFoundError();
      }
      if (
        (table.status !== 'free' && !isOwnReservation) ||
        (reservation && !isOwnReservation)
      ) {
        throw new LimitedPersistenceConflictError(
          'A requested physical table is not available.',
        );
      }
    }
    this.releaseMemoryReservations(
      (reservation) =>
        reservation.ownerType === 'LIMITED_SESSION' &&
        reservation.ownerId === id,
    );
    session.draftTableIds = [...tableIds];
    for (const tableId of tableIds) {
      this.tableReservations.set(tableId, {
        id: randomUUID(),
        eventId: session.eventId,
        tableId,
        ownerType: 'LIMITED_SESSION',
        ownerId: id,
        purpose: 'DRAFT',
        createdAt: new Date(),
      });
      const table = await this.findTableById(tableId);
      if (table) table.status = 'occupied';
    }
    return session;
  }

  async saveLimitedTableFlow(
    id: string,
    input: {
      seats?: Array<{
        participantId: string;
        draftSeat: number | null;
        seated: boolean;
      }>;
      phaseAcks?: string[];
      seatLayout?: 'square' | 'long';
    },
  ): Promise<StoredLimitedSession> {
    const session = this.requireLimitedSession(id);
    if (input.seats) {
      if (session.status !== 'SEATING') {
        throw new LimitedPersistenceConflictError(
          'Seats can only change while the pod is seating.',
        );
      }
      const seats = input.seats
        .map((row) => row.draftSeat)
        .filter((seat): seat is number => seat !== null);
      assertUnique(seats, 'Limited draft seat');
      for (const row of input.seats) {
        const participant = session.participants.find(
          (person) => person.participantId === row.participantId,
        );
        if (!participant) {
          throw new Error('Limited participant is not in this session.');
        }
        participant.draftSeat = row.draftSeat;
        participant.seatedConfirmed = row.seated;
      }
    }
    if (input.phaseAcks) {
      session.phaseAcks = [...input.phaseAcks];
    }
    if (input.seatLayout) {
      session.seatLayout = input.seatLayout;
    }
    return session;
  }

  async updateLimitedSessionPhase(
    id: string,
    patch: LimitedSessionPhasePatch,
  ): Promise<StoredLimitedSession> {
    const session = this.requireLimitedSession(id);
    if (session.status !== patch.status) {
      session.phaseAcks = [];
    }
    session.status = patch.status;
    if ('timer' in patch) session.timer = patch.timer ?? null;
    if ('currentRound' in patch) session.currentRound = patch.currentRound ?? null;
    if (patch.startedAt !== undefined) session.startedAt = patch.startedAt;
    if ('completedAt' in patch) session.completedAt = patch.completedAt ?? null;
    const participantStatus =
      patch.status === 'DRAFTING'
        ? 'DRAFTING'
        : patch.status === 'DECKBUILDING'
          ? 'DECKBUILDING'
          : patch.status === 'ROUND_ACTIVE'
            ? 'PLAYING'
            : patch.status === 'BETWEEN_ROUNDS'
              ? 'WAITING_FOR_ROUND'
              : patch.status === 'SEATING'
                ? 'ASSIGNED'
                : null;
    if (participantStatus) {
      for (const participant of session.participants) {
        if (participant.status !== 'DROPPED') {
          participant.status = participantStatus;
        }
      }
    }
    if (!['SEATING', 'DRAFTING', 'DECKBUILDING'].includes(patch.status)) {
      this.releaseMemoryReservations(
        (reservation) =>
          reservation.ownerType === 'LIMITED_SESSION' &&
          reservation.ownerId === id,
      );
    }
    return session;
  }

  async createLimitedRound(
    input: NewStoredLimitedRound,
  ): Promise<StoredLimitedRound> {
    const session = this.requireLimitedSession(input.sessionId);
    if (session.rounds.some((round) => round.number === input.number)) {
      throw new LimitedPersistenceConflictError(
        'That Limited round number already exists.',
      );
    }
    assertUnique(
      input.matches.map((match) => match.position),
      'Limited match position',
    );
    const activeMembers = new Set(
      session.participants
        .filter((row) => row.status !== 'DROPPED')
        .map((row) => row.participantId),
    );
    const roundParticipants: string[] = [];
    const tableIds: string[] = [];
    for (const match of input.matches) {
      roundParticipants.push(match.playerAId);
      if (match.playerBId) roundParticipants.push(match.playerBId);
      if (!activeMembers.has(match.playerAId) ||
          (match.playerBId && !activeMembers.has(match.playerBId))) {
        throw new Error('Limited match participant is not active in the session.');
      }
      if (match.playerAId === match.playerBId) {
        throw new Error('Limited participant cannot play themselves.');
      }
      if (!match.playerBId && match.outcome !== 'BYE') {
        throw new Error('A one-player Limited match must be a bye.');
      }
      if (match.tableId) tableIds.push(match.tableId);
    }
    assertUnique(roundParticipants, 'Limited round participant');
    assertUnique(tableIds, 'Limited match table');
    const previousMatchIds = new Set(
      session.rounds.flatMap((round) => round.matches.map((match) => match.id)),
    );
    for (const tableId of tableIds) {
      const table = await this.findTableById(tableId);
      if (!table || table.eventId !== session.eventId) throw new TableNotFoundError();
      const reservation = this.tableReservations.get(tableId);
      const isOwnDraftReservation =
        reservation?.ownerType === 'LIMITED_SESSION' &&
        reservation.ownerId === session.id;
      if (table.status !== 'free' && !isOwnDraftReservation) {
        throw new LimitedPersistenceConflictError(
          'A requested physical table is not available.',
        );
      }
      if (
        reservation &&
        !(
          isOwnDraftReservation ||
          reservation.ownerType === 'LIMITED_MATCH' &&
          previousMatchIds.has(reservation.ownerId)
        )
      ) {
        throw new LimitedPersistenceConflictError(
          'A requested physical table is already reserved.',
        );
      }
    }
    this.releaseMemoryReservations((reservation) => {
      if (
        reservation.ownerType === 'LIMITED_SESSION' &&
        reservation.ownerId === session.id
      ) {
        return true;
      }
      if (reservation.ownerType !== 'LIMITED_MATCH') return false;
      return previousMatchIds.has(reservation.ownerId);
    });
    const roundId = randomUUID();
    const now = input.startedAt ?? new Date();
    const matches: StoredLimitedMatch[] = input.matches.map((match) => ({
      id: randomUUID(),
      roundId,
      roundNumber: input.number,
      position: match.position,
      playerAId: match.playerAId,
      playerBId: match.playerBId ?? null,
      tableId: match.tableId ?? null,
      tableLabel: match.tableId
        ? (this.tables.get(session.eventId) ?? []).find(
            (table) => table.id === match.tableId,
          )?.label ?? null
        : null,
      status: match.status ?? (match.outcome ? 'COMPLETED' : 'PENDING'),
      bestOf: match.bestOf,
      outcome: match.outcome ?? null,
      gameWinners: null,
      playerAGameWins: match.playerAGameWins ?? null,
      playerBGameWins: match.playerBGameWins ?? null,
      reportedAt: match.reportedAt ?? (match.outcome ? now : null),
    }));
    const round: StoredLimitedRound = {
      id: roundId,
      sessionId: session.id,
      number: input.number,
      status: input.status ?? 'PENDING',
      matches,
      createdAt: now,
      startedAt: input.startedAt ?? null,
      completedAt: null,
    };
    session.rounds.push(round);
    session.currentRound = input.number;
    for (const match of matches) {
      if (match.outcome) {
        this.limitedResultAudits.set(match.id, [
          {
            id: randomUUID(),
            matchId: match.id,
            previousOutcome: null,
            previousPlayerAGameWins: null,
            previousPlayerBGameWins: null,
            outcome: match.outcome,
            playerAGameWins: match.playerAGameWins ?? 0,
            playerBGameWins: match.playerBGameWins ?? 0,
            correctionReason: null,
            correctedByParticipantId: null,
            createdAt: match.reportedAt ?? now,
          },
        ]);
      }
      if (match.tableId) {
        this.tableReservations.set(match.tableId, {
          id: randomUUID(),
          eventId: session.eventId,
          tableId: match.tableId,
          ownerType: 'LIMITED_MATCH',
          ownerId: match.id,
          purpose: 'MATCH',
          createdAt: new Date(),
        });
        const table = await this.findTableById(match.tableId);
        if (table) table.status = 'occupied';
      }
    }
    return round;
  }

  async updateLimitedRound(
    id: string,
    patch: LimitedRoundPatch,
  ): Promise<StoredLimitedRound> {
    const round = [...this.limitedSessions.values()]
      .flatMap((session) => session.rounds)
      .find((row) => row.id === id);
    if (!round) throw new Error('Limited round not found.');
    round.status = patch.status;
    if (patch.startedAt !== undefined) round.startedAt = patch.startedAt;
    if ('completedAt' in patch) round.completedAt = patch.completedAt ?? null;
    if (patch.status === 'COMPLETED') {
      const matchIds = new Set(round.matches.map((match) => match.id));
      this.releaseMemoryReservations(
        (reservation) =>
          reservation.ownerType === 'LIMITED_MATCH' &&
          matchIds.has(reservation.ownerId),
      );
    }
    return round;
  }

  async updateLimitedMatchProgress(input: LimitedMatchProgressInput): Promise<boolean> {
    const match = [...this.limitedSessions.values()].flatMap(s => s.rounds)
      .flatMap(r => r.matches).find(m => m.id === input.matchId);
    if (!match || match.status !== 'PLAYING' || match.outcome ||
        (match.playerAGameWins ?? 0) !== input.previousA ||
        (match.playerBGameWins ?? 0) !== input.previousB ||
        JSON.stringify(match.gameWinners) !== JSON.stringify(input.previousGameWinners) ||
        (match.currentGameStartedAt?.getTime() ?? null) !== (input.previousStartedAt?.getTime() ?? null)) return false;
    match.playerAGameWins = input.playerAGameWins;
    match.playerBGameWins = input.playerBGameWins;
    match.currentGameStartedAt = input.currentGameStartedAt;
    match.gameWinners = input.gameWinners;
    return true;
  }

  async finalizeLimitedMatchResult(
    input: FinalizeLimitedMatchResultInput,
  ): Promise<{
    match: StoredLimitedMatch;
    audit: StoredLimitedResultAudit;
    corrected: boolean;
  }> {
    const match = [...this.limitedSessions.values()]
      .flatMap((session) => session.rounds)
      .flatMap((round) => round.matches)
      .find((row) => row.id === input.matchId);
    if (!match) throw new Error('Limited match not found.');
    if (input.expected && !limitedResultIsCurrent(match, input.expected)) {
      throw new LimitedPersistenceConflictError('The match score changed. Refresh and try again.');
    }
    const corrected = match.outcome !== null;
    if (!corrected && !(input.expected && input.correctionReason) &&
        (input.outcome === 'PLAYER_A_WIN' || input.outcome === 'PLAYER_B_WIN') &&
        (input.playerAGameWins < (match.playerAGameWins ?? 0) || input.playerBGameWins < (match.playerBGameWins ?? 0))) {
      throw new LimitedPersistenceConflictError('The match score changed. Refresh before reporting the result.');
    }
    if (corrected && !input.correctionReason?.trim()) {
      throw new Error('A correction reason is required to change a result.');
    }
    if (input.outcome === 'BYE' ? match.playerBId !== null : match.playerBId === null) {
      throw new Error('Limited result does not match the pairing.');
    }
    const audit: StoredLimitedResultAudit = {
      id: randomUUID(),
      matchId: match.id,
      previousOutcome: match.outcome,
      previousGameWinners: match.gameWinners,
      gameWinners: input.gameWinners ?? null,
      previousPlayerAGameWins: match.playerAGameWins,
      previousPlayerBGameWins: match.playerBGameWins,
      outcome: input.outcome,
      playerAGameWins: input.playerAGameWins,
      playerBGameWins: input.playerBGameWins,
      correctionReason: input.correctionReason ?? null,
      correctedByParticipantId: input.correctedByParticipantId ?? null,
      createdAt: input.reportedAt ?? new Date(),
    };
    match.status = 'COMPLETED';
    match.gameWinners = input.gameWinners ?? null;
    match.outcome = input.outcome;
    match.playerAGameWins = input.playerAGameWins;
    match.playerBGameWins = input.playerBGameWins;
    match.reportedAt = input.reportedAt ?? audit.createdAt;
    const audits = this.limitedResultAudits.get(match.id) ?? [];
    audits.push(audit);
    this.limitedResultAudits.set(match.id, audits);
    if (match.tableId) {
      this.releaseMemoryReservations(
        (reservation) =>
          reservation.ownerType === 'LIMITED_MATCH' &&
          reservation.ownerId === match.id,
      );
    }
    return { match, audit, corrected };
  }

  async listLimitedResultAudits(
    eventId: string,
  ): Promise<StoredLimitedResultAudit[]> {
    const matchIds = new Set(
      [...this.limitedSessions.values()]
        .filter((session) => session.eventId === eventId)
        .flatMap((session) =>
          session.rounds.flatMap((round) =>
            round.matches.map((match) => match.id),
          ),
        ),
    );
    return [...this.limitedResultAudits.entries()]
      .filter(([matchId]) => matchIds.has(matchId))
      .flatMap(([, audits]) => audits)
      .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
  }

  async dropLimitedParticipant(
    sessionId: string,
    participantId: string,
    droppedAt = new Date(),
  ): Promise<StoredLimitedParticipant> {
    const participant = this.requireLimitedSession(sessionId).participants.find(
      (row) => row.participantId === participantId,
    );
    if (!participant) throw new Error('Limited participant not found.');
    participant.status = 'DROPPED';
    participant.droppedAt = droppedAt;
    const globalParticipant = await this.findParticipantById(participantId);
    if (globalParticipant) globalParticipant.status = 'joined';
    return participant;
  }

  async finishLimitedSession(
    id: string,
    status: 'COMPLETED' | 'CANCELLED',
    completedAt = new Date(),
  ): Promise<StoredLimitedSession> {
    const session = this.requireLimitedSession(id);
    session.status = status;
    session.completedAt = completedAt;
    session.timer = null;
    for (const participant of session.participants) {
      if (participant.status !== 'DROPPED') participant.status = 'COMPLETED';
      const globalParticipant = await this.findParticipantById(
        participant.participantId,
      );
      if (globalParticipant) globalParticipant.status = 'joined';
    }
    const matchIds = new Set(
      session.rounds.flatMap((round) => round.matches.map((match) => match.id)),
    );
    this.releaseMemoryReservations(
      (reservation) =>
        (reservation.ownerType === 'LIMITED_SESSION' &&
          reservation.ownerId === id) ||
        (reservation.ownerType === 'LIMITED_MATCH' &&
          matchIds.has(reservation.ownerId)),
    );
    return session;
  }

  private requireLimitedSession(id: string): StoredLimitedSession {
    const session = this.limitedSessions.get(id);
    if (!session) throw new Error('Limited session not found.');
    return session;
  }

  private releaseMemoryReservations(
    predicate: (reservation: StoredTableReservation) => boolean,
  ): void {
    for (const [tableId, reservation] of this.tableReservations) {
      if (predicate(reservation)) {
        this.tableReservations.delete(tableId);
        for (const tableList of this.tables.values()) {
          const table = tableList.find((row) => row.id === tableId);
          if (table) table.status = 'free';
        }
      }
    }
  }

  async listActiveTableReservations(
    eventId: string,
  ): Promise<StoredTableReservation[]> {
    return [...this.tableReservations.values()].filter(
      (reservation) => reservation.eventId === eventId,
    );
  }

  async claimTable(input: {
    eventId: string;
    tableId: string;
    ownerType: string;
    ownerId: string;
    purpose: string;
  }): Promise<StoredTableReservation> {
    const table = await this.findTableById(input.tableId);
    if (!table || table.eventId !== input.eventId) {
      throw new TableNotFoundError();
    }
    const existing = this.tableReservations.get(input.tableId);
    if (existing) {
      throw new TableConflictError(
        tableConflictMessage(table.label, existing.ownerType),
        input.tableId,
        {
          ownerType: existing.ownerType,
          ownerId: existing.ownerId,
        },
      );
    }
    if (table.status === 'disabled' || table.status === 'occupied') {
      throw new TableConflictError(
        tableConflictMessage(
          table.label,
          table.status === 'disabled' ? 'MANUAL_RESERVATION' : 'POD',
        ),
        input.tableId,
      );
    }
    const reservation: StoredTableReservation = {
      id: randomUUID(),
      eventId: input.eventId,
      tableId: input.tableId,
      ownerType: input.ownerType,
      ownerId: input.ownerId,
      purpose: input.purpose,
      createdAt: new Date(),
    };
    this.tableReservations.set(input.tableId, reservation);
    table.status = 'occupied';
    return reservation;
  }

  async releaseTableIfOwned(input: {
    tableId: string;
    ownerType: string;
    ownerId: string;
  }): Promise<boolean> {
    const reservation = this.tableReservations.get(input.tableId);
    if (
      !reservation ||
      reservation.ownerType !== input.ownerType ||
      reservation.ownerId !== input.ownerId
    ) {
      return false;
    }
    this.tableReservations.delete(input.tableId);
    const table = await this.findTableById(input.tableId);
    if (table && !this.tableReservations.has(input.tableId)) {
      table.status = 'free';
    }
    return true;
  }

  async releaseAllOwnedTables(input: {
    eventId: string;
    ownerType: string;
    ownerId: string;
  }): Promise<string[]> {
    const released: string[] = [];
    for (const [tableId, reservation] of [...this.tableReservations]) {
      if (
        reservation.eventId === input.eventId &&
        reservation.ownerType === input.ownerType &&
        reservation.ownerId === input.ownerId
      ) {
        this.tableReservations.delete(tableId);
        released.push(tableId);
        const table = await this.findTableById(tableId);
        if (table) table.status = 'free';
      }
    }
    return released;
  }

  async releaseRoundAssignmentClaims(
    eventId: string,
    roundId: string,
  ): Promise<string[]> {
    const prefix = `${roundId}:`;
    const released: string[] = [];
    for (const [tableId, reservation] of [...this.tableReservations]) {
      if (
        reservation.eventId === eventId &&
        reservation.ownerType === 'ROUND_ASSIGNMENT' &&
        reservation.ownerId.startsWith(prefix)
      ) {
        this.tableReservations.delete(tableId);
        released.push(tableId);
        const table = await this.findTableById(tableId);
        if (table) table.status = 'free';
      }
    }
    return released;
  }

  async upsertUserAccount(input: {
    authUserId: string;
    email?: string | null;
    displayName: string;
  }): Promise<StoredUserAccount> {
    const email = input.email?.trim().toLowerCase() ?? null;
    const existing =
      (await this.findUserAccountByAuthUserId(input.authUserId)) ??
      (email ? await this.findUserAccountByEmail(email) : undefined);
    const now = new Date();
    if (existing) {
      existing.authUserId = input.authUserId;
      if (email) {
        existing.email = email;
      }
      if (input.displayName.trim()) {
        existing.displayName = input.displayName.trim();
      }
      existing.updatedAt = now;
      return existing;
    }
    const created: StoredUserAccount = {
      id: randomUUID(),
      authUserId: input.authUserId,
      email,
      displayName: input.displayName.trim(),
      createdAt: now,
      updatedAt: now,
    };
    this.userAccounts.set(created.id, created);
    return created;
  }

  async upsertGoogleUserAccount(input: {
    authUserId: string; email: string; displayName: string; allowLegacyEmailLink: boolean;
  }): Promise<StoredUserAccount | undefined> {
    // No await between the identity checks and write: concurrent attempts cannot
    // reassign a legacy account after its first Google binding.
    const accounts = [...this.userAccounts.values()];
    const bound = accounts.find(user => user.authUserId === input.authUserId);
    if (bound) return bound;
    const existing = accounts.find(user => user.email?.toLowerCase() === input.email);
    if (existing) {
      if (!input.allowLegacyEmailLink || existing.authUserId.startsWith('google:')) return undefined;
      existing.authUserId = input.authUserId;
      existing.updatedAt = new Date();
      return existing;
    }
    const now = new Date();
    const created = { id: randomUUID(), authUserId: input.authUserId, email: input.email,
      displayName: input.displayName, createdAt: now, updatedAt: now };
    this.userAccounts.set(created.id, created);
    return created;
  }

  async findUserAccountById(
    id: string,
  ): Promise<StoredUserAccount | undefined> {
    return this.userAccounts.get(id);
  }

  async findUserAccountByAuthUserId(
    authUserId: string,
  ): Promise<StoredUserAccount | undefined> {
    for (const user of this.userAccounts.values()) {
      if (user.authUserId === authUserId) {
        return user;
      }
    }
    return undefined;
  }

  async findUserAccountByEmail(
    email: string,
  ): Promise<StoredUserAccount | undefined> {
    const normalized = email.trim().toLowerCase();
    for (const user of this.userAccounts.values()) {
      if (user.email?.toLowerCase() === normalized) {
        return user;
      }
    }
    return undefined;
  }

  async updateUserAccount(
    id: string,
    patch: AccountPatch,
  ): Promise<StoredUserAccount> {
    const user = this.userAccounts.get(id);
    if (!user) {
      throw new Error('User account not found.');
    }
    if (patch.avatar !== undefined) user.avatar = patch.avatar;
    if (patch.previousResults !== undefined) user.previousResults = patch.previousResults;
    if (patch.mythic) {
      const { key, value } = patch.mythic;
      user.mythicTotals ??= {};
      if (value) user.mythicTotals[key] = value;
      else delete user.mythicTotals[key];
    }
    if (patch.displayName !== undefined) {
      user.displayName = patch.displayName.trim();
    }
    user.updatedAt = new Date();
    return user;
  }

  async deleteUserAccount(id: string): Promise<void> {
    this.historyRemovals.delete(id);
    this.userAccounts.delete(id);
    for (const event of this.events.values()) {
      if (event.ownerUserId === id) {
        event.ownerUserId = null;
      }
    }
    for (const list of this.participants.values()) {
      for (const participant of list) {
        if (participant.userAccountId === id) {
          participant.userAccountId = null;
        }
      }
    }
    for (const guest of this.guestProfiles.values()) {
      if (guest.linkedUserAccountId === id) {
        guest.linkedUserAccountId = null;
      }
    }
    for (const record of this.gameRecords.values()) {
      for (const participant of record.participants) {
        if (participant.userAccountId === id) {
          participant.userAccountId = null;
        }
      }
    }
    for (const [playgroupId, playgroup] of [...this.playgroups]) {
      if (playgroup.ownerUserId === id) {
        await this.deletePlaygroup(playgroupId);
      }
    }
  }

  async insertAuthChallenge(input: {
    email: string;
    displayName?: string | null;
    codeHash: string;
    expiresAt: Date;
  }): Promise<StoredAuthChallenge> {
    const row: StoredAuthChallenge = {
      id: randomUUID(),
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName?.trim() || null,
      codeHash: input.codeHash,
      attempts: 0,
      expiresAt: input.expiresAt,
      consumedAt: null,
      createdAt: new Date(),
    };
    this.authChallenges.set(row.id, row);
    return row;
  }

  async findLatestAuthChallengeByEmail(
    email: string,
  ): Promise<StoredAuthChallenge | undefined> {
    const normalized = email.trim().toLowerCase();
    const candidates = [...this.authChallenges.values()]
      .filter((row) => row.email === normalized && row.consumedAt === null)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return candidates[0];
  }

  async incrementAuthChallengeAttempts(id: string): Promise<void> {
    const challenge = this.authChallenges.get(id);
    if (challenge) {
      challenge.attempts += 1;
    }
  }

  async consumeAuthChallenge(id: string, consumedAt: Date): Promise<void> {
    const challenge = this.authChallenges.get(id);
    if (challenge) {
      challenge.consumedAt = consumedAt;
    }
  }

  async insertPlaygroup(input: {
    ownerUserId: string;
    name: string;
    guestIdentityVerification?: GuestIdentityVerification;
  }): Promise<StoredPlaygroup> {
    const now = new Date();
    const row: StoredPlaygroup = {
      id: randomUUID(),
      ownerUserId: input.ownerUserId,
      name: input.name,
      guestIdentityVerification: input.guestIdentityVerification ?? 'NONE',
      createdAt: now,
      updatedAt: now,
    };
    this.playgroups.set(row.id, row);
    return row;
  }

  async findPlaygroupById(id: string): Promise<StoredPlaygroup | undefined> {
    return this.playgroups.get(id);
  }

  async listPlaygroupsForAdmin(offset: number, limit: number): Promise<StoredPlaygroup[]> {
    return [...this.playgroups.values()]
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || a.id.localeCompare(b.id))
      .slice(offset, offset + limit);
  }

  async listPlaygroupsByOwner(ownerUserId: string): Promise<StoredPlaygroup[]> {
    return [...this.playgroups.values()]
      .filter((row) => row.ownerUserId === ownerUserId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async updatePlaygroup(
    id: string,
    patch: {
      name?: string;
      guestIdentityVerification?: GuestIdentityVerification;
    },
  ): Promise<StoredPlaygroup> {
    const row = this.playgroups.get(id);
    if (!row) {
      throw new PlaygroupNotFoundError();
    }
    if (patch.name !== undefined) {
      row.name = patch.name;
    }
    if (patch.guestIdentityVerification !== undefined) {
      row.guestIdentityVerification = patch.guestIdentityVerification;
    }
    row.updatedAt = new Date();
    return row;
  }

  async deletePlaygroup(id: string): Promise<void> {
    this.playgroups.delete(id);
    for (const [guestId, guest] of [...this.guestProfiles]) {
      if (guest.playgroupId === id) {
        await this.deleteGuestProfile(guestId);
      }
    }
    for (const [deckId, deck] of [...this.savedDeckProfiles]) {
      if (deck.playgroupId === id) {
        this.savedDeckProfiles.delete(deckId);
      }
    }
    for (const event of this.events.values()) {
      if (event.playgroupId === id) {
        event.playgroupId = null;
      }
    }
    for (const record of this.gameRecords.values()) {
      if (record.playgroupId === id) {
        record.playgroupId = null;
      }
    }
  }

  async listEventsByPlaygroup(playgroupId: string): Promise<StoredEvent[]> {
    return [...this.events.values()]
      .filter((event) => event.playgroupId === playgroupId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async insertGuestProfile(input: {
    playgroupId: string;
    displayName: string;
    linkedUserAccountId?: string | null;
    lastSeenAt?: Date | null;
  }): Promise<StoredGuestProfile> {
    const now = new Date();
    const row: StoredGuestProfile = {
      id: randomUUID(),
      playgroupId: input.playgroupId,
      displayName: input.displayName,
      linkedUserAccountId: input.linkedUserAccountId ?? null,
      archivedAt: null,
      lastSeenAt: input.lastSeenAt ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.guestProfiles.set(row.id, row);
    const playgroup = this.playgroups.get(input.playgroupId);
    if (playgroup) {
      playgroup.updatedAt = now;
    }
    return row;
  }

  async findGuestProfileById(
    id: string,
  ): Promise<StoredGuestProfile | undefined> {
    return this.guestProfiles.get(id);
  }

  async listGuestProfilesByPlaygroup(
    playgroupId: string,
    options?: { includeArchived?: boolean },
  ): Promise<StoredGuestProfile[]> {
    return [...this.guestProfiles.values()]
      .filter(
        (row) =>
          row.playgroupId === playgroupId &&
          (options?.includeArchived || row.archivedAt === null),
      )
      .sort((a, b) => {
        const aSeen = a.lastSeenAt?.getTime() ?? 0;
        const bSeen = b.lastSeenAt?.getTime() ?? 0;
        if (bSeen !== aSeen) return bSeen - aSeen;
        return a.displayName.localeCompare(b.displayName);
      });
  }

  async listGuestProfilesByLinkedUser(
    userAccountId: string,
  ): Promise<StoredGuestProfile[]> {
    return [...this.guestProfiles.values()].filter(
      (row) => row.linkedUserAccountId === userAccountId && row.archivedAt === null,
    );
  }

  async issueGuestClaim(id: string, digest: string, expiresAt: Date) {
    const guest = this.guestProfiles.get(id);
    if (!guest || guest.archivedAt || guest.linkedUserAccountId) throw new GuestProfileNotFoundError();
    guest.claimDigest = digest;
    guest.claimExpiresAt = expiresAt;
  }

  async claimGuest(input: GuestClaim) {
    const guest = this.guestProfiles.get(input.guestId);
    const account = this.userAccounts.get(input.accountId);
    if (!guest || !account || guest.playgroupId !== input.playgroupId || guest.archivedAt ||
        guest.linkedUserAccountId || (input.digest && (guest.claimDigest !== input.digest ||
        !guest.claimExpiresAt || guest.claimExpiresAt <= input.now))) throw new GuestProfileNotFoundError();
    if (input.adjusted) {
      if (JSON.stringify(account.previousResults) !== JSON.stringify(input.previous)) throw new GuestProfileNotFoundError();
      account.previousResults = input.adjusted;
    }
    guest.claimDigest = null;
    guest.claimExpiresAt = null;
    guest.linkedUserAccountId = account.id;
    guest.updatedAt = input.now;
    for (const game of this.gameRecords.values()) {
      if (game.source !== 'PODYGUARD' || game.playgroupId !== guest.playgroupId) continue;
      for (const seat of game.participants) {
        if (seat.guestProfileId === guest.id && !seat.userAccountId) seat.userAccountId = account.id;
      }
    }
    return guest;
  }

  async updateGuestProfile(
    id: string,
    patch: {
      displayName?: string;
      linkedUserAccountId?: string | null;
      archivedAt?: Date | null;
      lastSeenAt?: Date | null;
    },
  ): Promise<StoredGuestProfile> {
    const row = this.guestProfiles.get(id);
    if (!row) {
      throw new GuestProfileNotFoundError();
    }
    if (patch.displayName !== undefined) {
      row.displayName = patch.displayName;
    }
    if (patch.displayName !== undefined || patch.archivedAt !== undefined) {
      row.claimDigest = null;
      row.claimExpiresAt = null;
    }
    if (patch.linkedUserAccountId !== undefined) {
      row.linkedUserAccountId = patch.linkedUserAccountId;
    }
    if (patch.archivedAt !== undefined) {
      row.archivedAt = patch.archivedAt;
    }
    if (patch.lastSeenAt !== undefined) {
      row.lastSeenAt = patch.lastSeenAt;
    }
    row.updatedAt = new Date();
    return row;
  }

  async deleteGuestProfile(id: string): Promise<void> {
    this.guestProfiles.delete(id);
    for (const [deckId, deck] of [...this.savedDeckProfiles]) {
      if (deck.guestProfileId === id) {
        await this.deleteSavedDeckProfile(deckId);
      }
    }
    for (const list of this.participants.values()) {
      for (const participant of list) {
        if (participant.guestProfileId === id) {
          participant.guestProfileId = null;
        }
      }
    }
    for (const record of this.gameRecords.values()) {
      for (const participant of record.participants) {
        if (participant.guestProfileId === id) {
          participant.guestProfileId = null;
        }
      }
    }
  }

  async mergeGuestProfiles(input: {
    playgroupId: string;
    sourceGuestId: string;
    targetGuestId: string;
  }): Promise<StoredGuestProfile> {
    const source = this.guestProfiles.get(input.sourceGuestId);
    const target = this.guestProfiles.get(input.targetGuestId);
    if (
      !source ||
      !target ||
      source.playgroupId !== input.playgroupId ||
      target.playgroupId !== input.playgroupId
    ) {
      throw new GuestProfileNotFoundError();
    }
    for (const deck of this.savedDeckProfiles.values()) {
      if (deck.guestProfileId === source.id) {
        deck.guestProfileId = target.id;
        deck.preferred = false;
      }
    }
    for (const list of this.participants.values()) {
      for (const participant of list) {
        if (participant.guestProfileId === source.id) {
          participant.guestProfileId = target.id;
        }
      }
    }
    for (const record of this.gameRecords.values()) {
      for (const participant of record.participants) {
        if (participant.guestProfileId === source.id) {
          participant.guestProfileId = target.id;
        }
      }
    }
    target.claimDigest = null;
    target.claimExpiresAt = null;
    if (!target.linkedUserAccountId && source.linkedUserAccountId) {
      target.linkedUserAccountId = source.linkedUserAccountId;
    }
    if (
      source.lastSeenAt &&
      (!target.lastSeenAt ||
        source.lastSeenAt.getTime() > target.lastSeenAt.getTime())
    ) {
      target.lastSeenAt = source.lastSeenAt;
    }
    target.updatedAt = new Date();
    this.guestProfiles.delete(source.id);
    return target;
  }

  async insertSavedDeckProfile(
    input: NewStoredSavedDeckProfile,
  ): Promise<StoredSavedDeckProfile> {
    const now = new Date();
    if (input.preferred) {
      for (const deck of this.savedDeckProfiles.values()) {
        if (deck.guestProfileId === input.guestProfileId) {
          deck.preferred = false;
        }
      }
    }
    const row: StoredSavedDeckProfile = {
      id: randomUUID(),
      playgroupId: input.playgroupId,
      guestProfileId: input.guestProfileId,
      format: input.format,
      deckName: input.deckName ?? null,
      commanderName: input.commanderName ?? null,
      commanderScryfallId: input.commanderScryfallId ?? null,
      commanders: input.commanders ? [...input.commanders] : [],
      bracket: input.bracket ?? null,
      poolId: input.poolId,
      preferred: input.preferred ?? false,
      timesUsed: input.timesUsed ?? 0,
      lastUsedAt: input.lastUsedAt ?? null,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.savedDeckProfiles.set(row.id, row);
    return row;
  }

  async findSavedDeckProfileById(
    id: string,
  ): Promise<StoredSavedDeckProfile | undefined> {
    return this.savedDeckProfiles.get(id);
  }

  async listSavedDeckProfilesByPlaygroup(
    playgroupId: string,
    options?: { includeArchived?: boolean },
  ): Promise<StoredSavedDeckProfile[]> {
    return [...this.savedDeckProfiles.values()]
      .filter(
        (row) =>
          row.playgroupId === playgroupId &&
          (options?.includeArchived || row.archivedAt === null),
      )
      .sort(compareSavedDeckOrder);
  }

  async listSavedDeckProfilesByGuest(
    guestProfileId: string,
    options?: { includeArchived?: boolean },
  ): Promise<StoredSavedDeckProfile[]> {
    return [...this.savedDeckProfiles.values()]
      .filter(
        (row) =>
          row.guestProfileId === guestProfileId &&
          (options?.includeArchived || row.archivedAt === null),
      )
      .sort(compareSavedDeckOrder);
  }

  async updateSavedDeckProfile(
    id: string,
    patch: Partial<
      Omit<NewStoredSavedDeckProfile, 'playgroupId' | 'guestProfileId'>
    > & {
      archivedAt?: Date | null;
      timesUsed?: number;
      lastUsedAt?: Date | null;
    },
  ): Promise<StoredSavedDeckProfile> {
    const row = this.savedDeckProfiles.get(id);
    if (!row) {
      throw new SavedDeckNotFoundError();
    }
    if (patch.preferred === true) {
      for (const other of this.savedDeckProfiles.values()) {
        if (other.guestProfileId === row.guestProfileId && other.id !== row.id) {
          other.preferred = false;
        }
      }
    }
    if (patch.format !== undefined) row.format = patch.format;
    if (patch.deckName !== undefined) row.deckName = patch.deckName ?? null;
    if (patch.commanderName !== undefined) {
      row.commanderName = patch.commanderName ?? null;
    }
    if (patch.commanderScryfallId !== undefined) {
      row.commanderScryfallId = patch.commanderScryfallId ?? null;
    }
    if (patch.commanders !== undefined) {
      row.commanders = [...patch.commanders];
    }
    if (patch.bracket !== undefined) row.bracket = patch.bracket ?? null;
    if (patch.poolId !== undefined) row.poolId = patch.poolId;
    if (patch.preferred !== undefined) row.preferred = patch.preferred;
    if (patch.timesUsed !== undefined) row.timesUsed = patch.timesUsed;
    if (patch.lastUsedAt !== undefined) row.lastUsedAt = patch.lastUsedAt;
    if (patch.archivedAt !== undefined) row.archivedAt = patch.archivedAt;
    row.updatedAt = new Date();
    return row;
  }

  async deleteSavedDeckProfile(id: string): Promise<void> {
    this.savedDeckProfiles.delete(id);
    for (const list of this.participants.values()) {
      for (const participant of list) {
        if (participant.savedDeckProfileId === id) {
          participant.savedDeckProfileId = null;
        }
      }
    }
    for (const record of this.gameRecords.values()) {
      for (const participant of record.participants) {
        if (participant.savedDeckProfileId === id) {
          participant.savedDeckProfileId = null;
        }
      }
    }
  }

  async removePersonalHistory(accountId: string, shared: string[], imported: string[], clearTotals: boolean) {
    const removed = this.historyRemovals.get(accountId) ?? new Set<string>();
    for (const id of shared) removed.add(id);
    this.historyRemovals.set(accountId, removed);
    for (const id of imported) {
      const row = this.gameRecords.get(id);
      if (row?.source === 'MYTHIC_TOOLS' && row.sourceType === 'MANUAL' &&
          row.sourceId.startsWith(accountId + ':')) this.gameRecords.delete(id);
    }
    const account = this.userAccounts.get(accountId);
    if (account && clearTotals) {
      account.previousResults = null;
      account.mythicTotals = {};
      account.updatedAt = new Date();
    }
  }

  async removeMythicGames(accountId: string) {
    for (const [id, game] of this.gameRecords) {
      if (game.source === 'MYTHIC_TOOLS' && game.sourceType === 'MANUAL' &&
          game.sourceId.startsWith(accountId + ':')) this.gameRecords.delete(id);
    }
  }

  async upsertGameRecord(
    input: UpsertStoredGameRecordInput,
  ): Promise<StoredGameRecord> {
    const existing = [...this.gameRecords.values()].find(
      (row) =>
        row.source === input.source &&
        row.sourceType === input.sourceType &&
        row.sourceId === input.sourceId,
    );
    const now = new Date();
    if (input.sourceType === 'LOCAL_PLAY') {
      if (existing) return this.withAvatars(existing);
      for (const seat of input.participants) {
        const guest = seat.guestProfileId && this.guestProfiles.get(seat.guestProfileId);
        if (guest) guest.lastSeenAt = now;
        const deck = seat.savedDeckProfileId && this.savedDeckProfiles.get(seat.savedDeckProfileId);
        if (deck) {
          deck.lastUsedAt = now;
          deck.timesUsed++;
        }
      }
    }
    const recordId = existing?.id ?? randomUUID();
    const participants = input.participants.map((p) => ({
      id: randomUUID(),
      gameRecordId: recordId,
      eventParticipantId: p.eventParticipantId ?? null,
      userAccountId: p.userAccountId ?? null,
      guestProfileId: p.guestProfileId ?? null,
      displayNameSnapshot: p.displayNameSnapshot,
      savedDeckProfileId: p.savedDeckProfileId ?? null,
      deckNameSnapshot: p.deckNameSnapshot ?? null,
      commanderNameSnapshot: p.commanderNameSnapshot ?? null,
      commandersSnapshot: p.commandersSnapshot ?? undefined,
      commanderScryfallIdSnapshot: p.commanderScryfallIdSnapshot ?? null,
      bracketSnapshot: p.bracketSnapshot ?? null,
      resultType: p.resultType ?? null,
      placement: p.placement ?? null,
      teamId: p.teamId ?? null,
      createdAt: now,
    }));
    const record: StoredGameRecord = {
      id: recordId,
      source: input.source,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      eventId: input.eventId ?? null,
      playgroupId: input.playgroupId ?? null,
      gameMode: input.gameMode,
      format: input.format ?? null,
      poolId: input.poolId ?? null,
      durationSeconds: input.durationSeconds ?? null,
      startedAt: input.startedAt ?? null,
      endedAt: input.endedAt,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      participants,
    };
    this.gameRecords.set(recordId, record);
    return record;
  }

  private withAvatars(record: StoredGameRecord): StoredGameRecord {
    return {
      ...record,
      participants: record.participants.map(p => {
        const id = p.userAccountId ?? (p.guestProfileId && this.guestProfiles.get(p.guestProfileId)?.linkedUserAccountId);
        return { ...p, userAccountId: id || null, avatar: id ? this.userAccounts.get(id)?.avatar : undefined };
      }),
    };
  }

  async listGameRecordsByPlaygroup(
    playgroupId: string,
  ): Promise<StoredGameRecord[]> {
    return [...this.gameRecords.values()]
      .filter((row) => row.playgroupId === playgroupId)
      .sort((a, b) => b.endedAt.getTime() - a.endedAt.getTime())
      .map(row => this.withAvatars(row));
  }

  async listGameRecordsByEvent(eventId: string): Promise<StoredGameRecord[]> {
    return [...this.gameRecords.values()]
      .filter((row) => row.eventId === eventId)
      .sort((a, b) => b.endedAt.getTime() - a.endedAt.getTime())
      .map(row => this.withAvatars(row));
  }

  async listGameRecordsForIdentity(input: {
    personalHistoryFor?: string;
    guestProfileIds?: string[];
    userAccountIds?: string[];
  }): Promise<StoredGameRecord[]> {
    const guestSet = new Set(input.guestProfileIds ?? []);
    const userSet = new Set(input.userAccountIds ?? []);
    if (guestSet.size === 0 && userSet.size === 0) {
      return [];
    }
    const removed = input.personalHistoryFor ? this.historyRemovals.get(input.personalHistoryFor) : undefined;
    return [...this.gameRecords.values()]
      .filter(record => !removed?.has(record.id))
      .filter((record) =>
        record.participants.some(
          (p) =>
            (p.guestProfileId && guestSet.has(p.guestProfileId)) ||
            (p.userAccountId && userSet.has(p.userAccountId)),
        ),
      )
      .sort((a, b) => b.endedAt.getTime() - a.endedAt.getTime())
      .map(row => this.withAvatars(row));
  }

  private findPod(podId: string): StoredPod | undefined {
    for (const list of this.pods.values()) {
      const found = list.find((row) => row.id === podId);
      if (found) {
        return found;
      }
    }
    return undefined;
  }

  private findDeck(deckId: string): StoredDeck | undefined {
    for (const list of this.decks.values()) {
      const found = list.find((row) => row.id === deckId);
      if (found) {
        return found;
      }
    }
    return undefined;
  }
}

function assertUnique<T>(values: readonly T[], label: string): void {
  if (new Set(values).size !== values.length) {
    throw new LimitedPersistenceConflictError(`${label} must be unique.`);
  }
}

function toCompletedGame(pod: StoredPod): StoredCompletedGame {
  return {
    id: pod.id,
    eventId: pod.eventId,
    poolId: pod.poolId ?? 'open',
    memberIds: [...pod.memberIds],
    trackerUsed: pod.trackerUsed,
    winnerParticipantId: pod.winnerParticipantId ?? null,
    durationSeconds: pod.durationSeconds ?? null,
    completedAt: pod.completedAt ?? null,
    createdAt: pod.createdAt ?? new Date(),
    rating: pod.rating ?? null,
    seats: pod.seats ?? pod.memberIds.map((participantId) => ({
      participantId,
      waitSeconds: 0,
      assignedPoolId: pod.poolId ?? 'open',
    })),
  };
}

function compareSavedDeckOrder(
  a: StoredSavedDeckProfile,
  b: StoredSavedDeckProfile,
): number {
  if (a.preferred !== b.preferred) {
    return a.preferred ? -1 : 1;
  }
  const aUsed = a.lastUsedAt?.getTime() ?? 0;
  const bUsed = b.lastUsedAt?.getTime() ?? 0;
  if (bUsed !== aUsed) {
    return bUsed - aUsed;
  }
  if (b.timesUsed !== a.timesUsed) {
    return b.timesUsed - a.timesUsed;
  }
  return a.createdAt.getTime() - b.createdAt.getTime();
}

