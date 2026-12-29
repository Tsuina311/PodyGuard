import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  integer,
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Enum values must stay aligned with @podyguard/shared.
 * Drizzle Kit loads this file via CJS, so we keep literal unions here
 * instead of importing the shared package.
 */
export const eventStatusEnum = pgEnum('event_status', [
  'open',
  'locked',
  'closed',
]);

export const participantStatusEnum = pgEnum('participant_status', [
  'joined',
  'ready',
  'matched',
  'playing',
  'paused',
  'left',
]);

export const physicalTableStatusEnum = pgEnum('physical_table_status', [
  'free',
  'occupied',
  'disabled',
]);

export const podStatusEnum = pgEnum('pod_status', [
  'formed',
  'playing',
  'completed',
  'cancelled',
]);

export const gameModeEnum = pgEnum('game_mode', [
  'duel',
  'multiplayer',
  'commander',
  'duel-commander',
  'brawl',
  'treachery',
  'two-headed-giant',
  'archenemy-commander',
  'emperor',
  'star',
  'assassin',
]);

export const rulesFormatEnum = pgEnum('rules_format', ['normal', 'commander']);

export const treacheryRoleEnum = pgEnum('treachery_role', [
  'leader',
  'guardian',
  'assassin',
  'traitor',
]);

export const limitedModeEnum = pgEnum('limited_mode', [
  'BOOSTER_DRAFT',
  'PICK_TWO_DRAFT',
  'SEALED',
  'WINSTON_DRAFT',
]);

export const limitedSessionStatusEnum = pgEnum('limited_session_status', [
  'FORMING',
  'SEATING',
  'DRAFTING',
  'DECKBUILDING',
  'ROUND_ACTIVE',
  'BETWEEN_ROUNDS',
  'COMPLETED',
  'CANCELLED',
]);

export const limitedParticipantStatusEnum = pgEnum(
  'limited_participant_status',
  [
    'QUEUED',
    'ASSIGNED',
    'DRAFTING',
    'DECKBUILDING',
    'WAITING_FOR_ROUND',
    'PLAYING',
    'COMPLETED',
    'DROPPED',
  ],
);

export const limitedRoundStatusEnum = pgEnum('limited_round_status', [
  'PENDING',
  'ACTIVE',
  'COMPLETED',
]);

export const limitedMatchStatusEnum = pgEnum('limited_match_status', [
  'PENDING',
  'PLAYING',
  'COMPLETED',
]);

export const limitedMatchOutcomeEnum = pgEnum('limited_match_outcome', [
  'PLAYER_A_WIN',
  'PLAYER_B_WIN',
  'DRAW',
  'DOUBLE_LOSS',
  'BYE',
]);

export const limitedTimerPhaseEnum = pgEnum('limited_timer_phase', [
  'DRAFTING',
  'DECKBUILDING',
  'ROUND',
]);

export const limitedTimerStatusEnum = pgEnum('limited_timer_status', [
  'RUNNING',
  'PAUSED',
  'EXPIRED',
]);

/**
 * Minimal foundation tables for Phase 0 connectivity.
 * Domain tables expand in Phase 1+.
 */
export const schemaMeta = pgTable('schema_meta', {
  id: uuid('id').defaultRandom().primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const userAccounts = pgTable(
  'user_accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    authUserId: text('auth_user_id').notNull().unique(),
    avatar: text('avatar').$type<import('@podyguard/shared').AvatarId>().notNull().default('initial'),
    previousResults: jsonb('previous_results').$type<import('@podyguard/shared').PreviousResults>(),
    mythicTotals: jsonb('mythic_totals').$type<Record<string, import('@podyguard/shared').MythicTotals>>().notNull().default({}),
    email: text('email'),
    displayName: text('display_name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('user_accounts_email_unique')
      .on(table.email)
      .where(sql`${table.email} is not null`),
  ],
);

export const authChallenges = pgTable(
  'auth_challenges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    displayName: text('display_name'),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index('auth_challenges_email_idx').on(table.email)],
);

export const playgroups = pgTable(
  'playgroups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => userAccounts.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    guestIdentityVerification: text('guest_identity_verification')
      .notNull()
      .default('NONE'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index('playgroups_owner_user_id_idx').on(table.ownerUserId)],
);

export const guestProfiles = pgTable(
  'guest_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    playgroupId: uuid('playgroup_id')
      .notNull()
      .references(() => playgroups.id, { onDelete: 'cascade' }),
    displayName: text('display_name').notNull(),
    claimDigest: text('claim_digest'),
    claimExpiresAt: timestamp('claim_expires_at', { withTimezone: true }),
    linkedUserAccountId: uuid('linked_user_account_id').references(
      () => userAccounts.id,
      { onDelete: 'set null' },
    ),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('guest_profiles_playgroup_id_idx').on(table.playgroupId),
    index('guest_profiles_playgroup_name_idx').on(
      table.playgroupId,
      table.displayName,
    ),
    index('guest_profiles_linked_user_idx').on(table.linkedUserAccountId),
  ],
);

export const savedDeckProfiles = pgTable(
  'saved_deck_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    playgroupId: uuid('playgroup_id')
      .notNull()
      .references(() => playgroups.id, { onDelete: 'cascade' }),
    guestProfileId: uuid('guest_profile_id')
      .notNull()
      .references(() => guestProfiles.id, { onDelete: 'cascade' }),
    format: text('format').notNull().default('commander'),
    deckName: text('deck_name'),
    commanderName: text('commander_name'),
    commanderScryfallId: text('commander_scryfall_id'),
    commanders: jsonb('commanders')
      .$type<
        Array<{
          oracleId: string;
          cardId: string;
          name: string;
          artCropUri: string;
          typeLine: string;
          oracleText: string;
          keywords: string[];
        }>
      >()
      .notNull()
      .default([]),
    bracket: integer('bracket'),
    poolId: text('pool_id').notNull().default('b3'),
    preferred: boolean('preferred').notNull().default(false),
    timesUsed: integer('times_used').notNull().default(0),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('saved_deck_profiles_playgroup_id_idx').on(table.playgroupId),
    index('saved_deck_profiles_guest_profile_id_idx').on(table.guestProfileId),
  ],
);

export const events = pgTable('events', {
  gameNightId: uuid('game_night_id').unique(),
  pregameAgreement: jsonb('pregame_agreement').$type<{ pace?: 'relaxed' | 'focused'; durationMinutes?: number; notes?: string }>().notNull().default({}),
  id: uuid('id').defaultRandom().primaryKey(),
  publicJoinCode: text('public_join_code').notNull().unique(),
  name: text('name').notNull(),
  status: eventStatusEnum('status').notNull().default('open'),
  gameMode: gameModeEnum('game_mode').notNull().default('commander'),
  rulesFormat: rulesFormatEnum('rules_format').notNull().default('commander'),
  /** Event-local host PIN hash. Not a Neon Auth account. */
  hostCredentialHash: text('host_credential_hash').notNull(),
  allowThreePods: boolean('allow_three_pods').notNull().default(true),
  allowFivePods: boolean('allow_five_pods').notNull().default(false),
  preferredPodSize: integer('preferred_pod_size').notNull().default(4),
  /**
   * Null keeps the established drop-in/drop-out queue. Tournament state is a
   * versionable JSON document because each format owns a different tree shape;
   * pod rows still hold the durable game/result records.
   */
  tournamentFormat: text('tournament_format'),
  tournamentState: jsonb('tournament_state'),
  limitedModeConfigs: jsonb('limited_mode_configs')
    .$type<
      Array<{
        mode: 'BOOSTER_DRAFT' | 'WINSTON_DRAFT' | 'PICK_TWO_DRAFT' | 'SEALED';
        enabled: boolean;
        matchStructure: 'BO1' | 'BO3';
        preferredCohortSize?: number;
        minCohortSize: number;
        maxCohortSize?: number;
        allowUndersizedLaunch: boolean;
        totalRounds: number | 'AUTO';
        draftMinutes?: number;
        deckbuildingMinutes: number;
        roundMinutes: number;
        tablePlan?: import('@podyguard/shared').LimitedTablePlan;
      }>
    >()
    .notNull()
    .default([]),
  /** Orthogonal to game_mode: ROLLING queue vs synchronous ROUNDS. */
  operationMode: text('operation_mode').notNull().default('ROLLING'),
  /** Null for ROLLING events; RoundEventState JSON for ROUNDS. */
  roundState: jsonb('round_state'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  challengePackId: text('challenge_pack_id')
    .notNull()
    .default('classic-commander-v1'),
  challengePackVersion: integer('challenge_pack_version').notNull().default(1),
  ownerUserId: uuid('owner_user_id').references(() => userAccounts.id, {
    onDelete: 'set null',
  }),
  playgroupId: uuid('playgroup_id').references(() => playgroups.id, {
    onDelete: 'set null',
  }),
  showReturningPlayerSuggestions: boolean('show_returning_player_suggestions')
    .notNull()
    .default(true),
  guestIdentityVerification: text('guest_identity_verification')
    .notNull()
    .default('NONE'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/** Durable idempotency records for explicitly retry-safe event creation. */
export const eventCreationKeys = pgTable('event_creation_keys', {
  keyHash: text('key_hash').primaryKey(),
  fingerprint: text('fingerprint').notNull(),
  eventId: uuid('event_id').references(() => events.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const physicalTables = pgTable('physical_tables', {
  area: jsonb('area').$type<import('@podyguard/shared').TableArea>(),
  id: uuid('id').defaultRandom().primaryKey(),
  eventId: uuid('event_id')
    .notNull()
    .references(() => events.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  status: physicalTableStatusEnum('status').notNull().default('free'),
  /** Optional floor / accessibility zone for round seating. */
  zone: text('zone'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const participants = pgTable('participants', {
  id: uuid('id').defaultRandom().primaryKey(),
  eventId: uuid('event_id')
    .notNull()
    .references(() => events.id, { onDelete: 'cascade' }),
  displayName: text('display_name').notNull(),
  isBot: boolean('is_bot').notNull().default(false),
  status: participantStatusEnum('status').notNull().default('joined'),
  flexCredits: integer('flex_credits').notNull().default(0),
  readyAt: timestamp('ready_at', { withTimezone: true }),
  limitedQueueMode: limitedModeEnum('limited_queue_mode'),
  limitedQueuedAt: timestamp('limited_queued_at', { withTimezone: true }),
  tablePreference: text('table_preference').notNull().default('none'),
  lockedTableId: uuid('locked_table_id').references(() => physicalTables.id, {
    onDelete: 'set null',
  }),
  preferredTableId: uuid('preferred_table_id').references(
    () => physicalTables.id,
    { onDelete: 'set null' },
  ),
  userAccountId: uuid('user_account_id').references(() => userAccounts.id, {
    onDelete: 'set null',
  }),
  guestProfileId: uuid('guest_profile_id').references(() => guestProfiles.id, {
    onDelete: 'set null',
  }),
  savedDeckProfileId: uuid('saved_deck_profile_id').references(
    () => savedDeckProfiles.id,
    { onDelete: 'set null' },
  ),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const deckOptions = pgTable('deck_options', {
  id: uuid('id').defaultRandom().primaryKey(),
  participantId: uuid('participant_id')
    .notNull()
    .references(() => participants.id, { onDelete: 'cascade' }),
  name: text('name'),
  poolId: text('pool_id').notNull(),
  preference: text('preference').notNull(),
  commanders: jsonb('commanders')
    .$type<
      Array<{
        oracleId: string;
        cardId: string;
        name: string;
        artCropUri: string;
        typeLine: string;
        oracleText: string;
        keywords: string[];
      }>
    >()
    .notNull()
    .default([]),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const pods = pgTable(
  'pods',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    tableId: uuid('table_id')
      .notNull()
      .references(() => physicalTables.id, { onDelete: 'restrict' }),
    poolId: text('pool_id').notNull().default('open'),
    status: podStatusEnum('status').notNull().default('formed'),
    trackerUsed: boolean('tracker_used'),
    tournamentMatchId: text('tournament_match_id'),
    winnerParticipantId: uuid('winner_participant_id').references(
      () => participants.id,
      { onDelete: 'set null' },
    ),
    durationSeconds: integer('duration_seconds'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    playingStartedAt: timestamp('playing_started_at', { withTimezone: true }),
    rating: integer('rating'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('pods_tournament_match_id_idx').on(table.tournamentMatchId),
  ],
);

export const podMembers = pgTable(
  'pod_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    podId: uuid('pod_id')
      .notNull()
      .references(() => pods.id, { onDelete: 'cascade' }),
    participantId: uuid('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    assignedPoolId: text('assigned_pool_id'),
    assignedDeckId: uuid('assigned_deck_id').references(() => deckOptions.id, {
      onDelete: 'set null',
    }),
    assignedDeckName: text('assigned_deck_name'),
    treacheryRole: treacheryRoleEnum('treachery_role'),
    treacheryIdentityId: integer('treachery_identity_id'),
    treacheryUnveiledAt: timestamp('treachery_unveiled_at', {
      withTimezone: true,
    }),
    waitSeconds: integer('wait_seconds'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('pod_members_pod_id_participant_id_unique').on(
      table.podId,
      table.participantId,
    ),
  ],
);

export const matchHistory = pgTable('match_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  eventId: uuid('event_id')
    .notNull()
    .references(() => events.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const matchHistoryMembers = pgTable('match_history_members', {
  id: uuid('id').defaultRandom().primaryKey(),
  matchHistoryId: uuid('match_history_id')
    .notNull()
    .references(() => matchHistory.id, { onDelete: 'cascade' }),
  participantId: uuid('participant_id')
    .notNull()
    .references(() => participants.id, { onDelete: 'cascade' }),
});

export const challengeCompletions = pgTable(
  'challenge_completions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    participantId: uuid('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    podId: uuid('pod_id')
      .notNull()
      .references(() => pods.id, { onDelete: 'cascade' }),
    challengeId: text('challenge_id').notNull(),
    scopeKey: text('scope_key').notNull(),
    points: integer('points').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('challenge_completions_scope_unique').on(
      table.eventId,
      table.participantId,
      table.challengeId,
      table.scopeKey,
    ),
  ],
);

export const challengePackVersions = pgTable(
  'challenge_pack_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    packId: text('pack_id').notNull(),
    version: integer('version').notNull(),
    pack: jsonb('pack').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('challenge_pack_versions_event_pack_version_unique').on(
      table.eventId,
      table.packId,
      table.version,
    ),
  ],
);

export const productEvents = pgTable('product_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  eventId: uuid('event_id')
    .notNull()
    .references(() => events.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const limitedSessions = pgTable(
  'limited_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    mode: limitedModeEnum('mode').notNull(),
    status: limitedSessionStatusEnum('status').notNull().default('FORMING'),
    label: text('label').notNull(),
    matchStructure: text('match_structure').notNull(),
    pairingPolicy: text('pairing_policy').notNull(),
    preferredCohortSize: integer('preferred_cohort_size'),
    minCohortSize: integer('min_cohort_size').notNull(),
    maxCohortSize: integer('max_cohort_size'),
    allowUndersizedLaunch: boolean('allow_undersized_launch')
      .notNull()
      .default(false),
    currentRound: integer('current_round'),
    totalRounds: integer('total_rounds').notNull(),
    draftTableIds: jsonb('draft_table_ids')
      .$type<string[]>()
      .notNull()
      .default([]),
    phaseAcks: jsonb('phase_acks').$type<string[]>().notNull().default([]),
    seatLayout: text('seat_layout').notNull().default('square'),
    timerPhase: limitedTimerPhaseEnum('timer_phase'),
    timerStatus: limitedTimerStatusEnum('timer_status'),
    timerDurationSeconds: integer('timer_duration_seconds'),
    timerStartedAt: timestamp('timer_started_at', { withTimezone: true }),
    timerTargetAt: timestamp('timer_target_at', { withTimezone: true }),
    timerPausedAt: timestamp('timer_paused_at', { withTimezone: true }),
    timerRemainingSecondsWhenPaused: integer(
      'timer_remaining_seconds_when_paused',
    ),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('limited_sessions_event_id_idx').on(table.eventId),
    check(
      'limited_sessions_cohort_sizes_check',
      sql`${table.minCohortSize} > 0
        and (${table.preferredCohortSize} is null or ${table.preferredCohortSize} >= ${table.minCohortSize})
        and (${table.maxCohortSize} is null or ${table.maxCohortSize} >= coalesce(${table.preferredCohortSize}, ${table.minCohortSize}))
        and ${table.totalRounds} > 0`,
    ),
  ],
);

export const limitedSessionParticipants = pgTable(
  'limited_session_participants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => limitedSessions.id, { onDelete: 'cascade' }),
    participantId: uuid('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'restrict' }),
    status: limitedParticipantStatusEnum('status')
      .notNull()
      .default('ASSIGNED'),
    draftSeat: integer('draft_seat'),
    seatedConfirmed: boolean('seated_confirmed').notNull().default(false),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    assignedAt: timestamp('assigned_at', { withTimezone: true }),
    droppedAt: timestamp('dropped_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('limited_session_participants_membership_unique').on(
      table.sessionId,
      table.participantId,
    ),
    uniqueIndex('limited_session_participants_active_activity_unique')
      .on(table.participantId)
      .where(
        sql`${table.status} not in ('COMPLETED', 'DROPPED')`,
      ),
    uniqueIndex('limited_session_participants_seat_unique')
      .on(table.sessionId, table.draftSeat)
      .where(sql`${table.draftSeat} is not null`),
    check(
      'limited_session_participants_draft_seat_check',
      sql`${table.draftSeat} is null or ${table.draftSeat} > 0`,
    ),
  ],
);

export const draftSeats = pgTable(
  'draft_seats',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => limitedSessions.id, { onDelete: 'cascade' }),
    participantId: uuid('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'restrict' }),
    seat: integer('seat').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('draft_seats_session_participant_unique').on(
      table.sessionId,
      table.participantId,
    ),
    uniqueIndex('draft_seats_session_seat_unique').on(
      table.sessionId,
      table.seat,
    ),
    check('draft_seats_seat_check', sql`${table.seat} > 0`),
  ],
);

export const limitedRounds = pgTable(
  'limited_rounds',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => limitedSessions.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    status: limitedRoundStatusEnum('status').notNull().default('PENDING'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('limited_rounds_session_number_unique').on(
      table.sessionId,
      table.number,
    ),
    check('limited_rounds_number_check', sql`${table.number} > 0`),
  ],
);

export const limitedMatches = pgTable(
  'limited_matches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roundId: uuid('round_id')
      .notNull()
      .references(() => limitedRounds.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    status: limitedMatchStatusEnum('status').notNull().default('PENDING'),
    bestOf: integer('best_of').notNull(),
    outcome: limitedMatchOutcomeEnum('outcome'),
    playerAGameWins: integer('player_a_game_wins'),
    playerBGameWins: integer('player_b_game_wins'),
    gameWinners: jsonb('game_winners').$type<Array<'A' | 'B' | null>>(),
    currentGameStartedAt: timestamp('current_game_started_at', { withTimezone: true }),
    reportedAt: timestamp('reported_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('limited_matches_round_position_unique').on(
      table.roundId,
      table.position,
    ),
    check('limited_matches_position_check', sql`${table.position} > 0`),
    check('limited_matches_best_of_check', sql`${table.bestOf} in (1, 3)`),
  ],
);

export const limitedMatchParticipants = pgTable(
  'limited_match_participants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roundId: uuid('round_id')
      .notNull()
      .references(() => limitedRounds.id, { onDelete: 'cascade' }),
    matchId: uuid('match_id')
      .notNull()
      .references(() => limitedMatches.id, { onDelete: 'cascade' }),
    participantId: uuid('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'restrict' }),
    slot: text('slot').notNull(),
  },
  (table) => [
    uniqueIndex('limited_match_participants_round_participant_unique').on(
      table.roundId,
      table.participantId,
    ),
    uniqueIndex('limited_match_participants_match_slot_unique').on(
      table.matchId,
      table.slot,
    ),
    check('limited_match_participants_slot_check', sql`${table.slot} in ('A', 'B')`),
  ],
);

export const limitedResultAudits = pgTable('limited_result_audits', {
  id: uuid('id').defaultRandom().primaryKey(),
  matchId: uuid('match_id')
    .notNull()
    .references(() => limitedMatches.id, { onDelete: 'cascade' }),
  previousOutcome: limitedMatchOutcomeEnum('previous_outcome'),
  previousPlayerAGameWins: integer('previous_player_a_game_wins'),
  previousPlayerBGameWins: integer('previous_player_b_game_wins'),
  outcome: limitedMatchOutcomeEnum('outcome').notNull(),
  previousGameWinners: jsonb('previous_game_winners').$type<Array<'A' | 'B' | null>>(),
  gameWinners: jsonb('game_winners').$type<Array<'A' | 'B' | null>>(),
  playerAGameWins: integer('player_a_game_wins').notNull(),
  playerBGameWins: integer('player_b_game_wins').notNull(),
  correctionReason: text('correction_reason'),
  correctedByParticipantId: uuid('corrected_by_participant_id').references(
    () => participants.id,
    { onDelete: 'set null' },
  ),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/**
 * Generic ownership ledger for physical tables. Owner ids intentionally have
 * no FK because multiple resource kinds (Limited sessions, matches, and future
 * schedulers) can reserve a table. The partial unique index prevents two live
 * owners from claiming the same table without changing Commander table state.
 */
export const tableReservations = pgTable(
  'table_reservations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    tableId: uuid('table_id')
      .notNull()
      .references(() => physicalTables.id, { onDelete: 'restrict' }),
    ownerType: text('owner_type').notNull(),
    // Text: Limited uses UUIDs; ROUND_ASSIGNMENT uses `${roundId}:${assignmentId}`.
    ownerId: text('owner_id').notNull(),
    purpose: text('purpose').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('table_reservations_active_table_unique')
      .on(table.tableId)
      .where(sql`${table.releasedAt} is null`),
    index('table_reservations_owner_idx').on(table.ownerType, table.ownerId),
  ],
);

export const displaySessionStatusEnum = pgEnum('display_session_status', [
  'PENDING',
  'ACTIVE',
  'REVOKED',
]);

export const displayModeEnum = pgEnum('display_mode', [
  'FLOOR',
  'QUEUES',
  'LIMITED',
  'AUTO',
]);

/**
 * Event-scoped read-only TV / projector sessions.
 * Permanent tokens are stored hashed; pairing codes are short-lived and single-use.
 */
export const displaySessions = pgTable(
  'display_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id').references(() => events.id, {
      onDelete: 'cascade',
    }),
    tokenHash: text('token_hash'),
    pairingCodeHash: text('pairing_code_hash'),
    pairingCodeLookup: text('pairing_code_lookup'),
    pairingExpiresAt: timestamp('pairing_expires_at', { withTimezone: true }),
    pairingAttempts: integer('pairing_attempts').notNull().default(0),
    status: displaySessionStatusEnum('status').notNull().default('PENDING'),
    label: text('label').notNull().default('Display'),
    mode: displayModeEnum('mode').notNull().default('FLOOR'),
    showPlayerNames: boolean('show_player_names').notNull().default(true),
    showQueues: boolean('show_queues').notNull().default(true),
    showTimers: boolean('show_timers').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [
    index('display_sessions_event_id_idx').on(table.eventId),
    uniqueIndex('display_sessions_token_hash_unique')
      .on(table.tokenHash)
      .where(sql`${table.tokenHash} is not null`),
    uniqueIndex('display_sessions_pairing_lookup_unique')
      .on(table.pairingCodeLookup)
      .where(sql`${table.pairingCodeLookup} is not null`),
  ],
);

export const displayAnnouncements = pgTable(
  'display_announcements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    message: text('message').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  },
  (table) => [index('display_announcements_event_id_idx').on(table.eventId)],
);

export const gameRecords = pgTable(
  'game_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    source: text('source').notNull().default('PODYGUARD'),
    sourceType: text('source_type').notNull(),
    sourceId: text('source_id').notNull(),
    eventId: uuid('event_id').references(() => events.id, {
      onDelete: 'set null',
    }),
    playgroupId: uuid('playgroup_id').references(() => playgroups.id, {
      onDelete: 'set null',
    }),
    gameMode: text('game_mode').notNull(),
    format: text('format'),
    poolId: text('pool_id'),
    durationSeconds: integer('duration_seconds'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('game_records_source_unique').on(
      table.source,
      table.sourceType,
      table.sourceId,
    ),
    index('game_records_event_id_idx').on(table.eventId),
    index('game_records_playgroup_id_idx').on(table.playgroupId),
  ],
);

// A shared game can be removed from one player's history without changing any seats.
export const personalHistoryRemovals = pgTable('personal_history_removals', {
  accountId: uuid('account_id').notNull().references(() => userAccounts.id, { onDelete: 'cascade' }),
  gameId: uuid('game_id').notNull().references(() => gameRecords.id, { onDelete: 'cascade' }),
}, table => [primaryKey({ columns: [table.accountId, table.gameId] })]);

export const gameRecordParticipants = pgTable(
  'game_record_participants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    gameRecordId: uuid('game_record_id')
      .notNull()
      .references(() => gameRecords.id, { onDelete: 'cascade' }),
    eventParticipantId: uuid('event_participant_id').references(
      () => participants.id,
      { onDelete: 'set null' },
    ),
    userAccountId: uuid('user_account_id').references(() => userAccounts.id, {
      onDelete: 'set null',
    }),
    guestProfileId: uuid('guest_profile_id').references(
      () => guestProfiles.id,
      { onDelete: 'set null' },
    ),
    displayNameSnapshot: text('display_name_snapshot').notNull(),
    savedDeckProfileId: uuid('saved_deck_profile_id').references(
      () => savedDeckProfiles.id,
      { onDelete: 'set null' },
    ),
    deckNameSnapshot: text('deck_name_snapshot'),
    commanderNameSnapshot: text('commander_name_snapshot'),
    commandersSnapshot: jsonb('commanders_snapshot').$type<Array<{ name: string; artCropUri: string }>>(),
    commanderScryfallIdSnapshot: text('commander_scryfall_id_snapshot'),
    bracketSnapshot: integer('bracket_snapshot'),
    resultType: text('result_type'),
    placement: integer('placement'),
    teamId: text('team_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('game_record_participants_record_id_idx').on(table.gameRecordId),
    index('game_record_participants_user_id_idx').on(table.userAccountId),
    index('game_record_participants_guest_id_idx').on(table.guestProfileId),
    index('game_record_participants_deck_id_idx').on(table.savedDeckProfileId),
  ],
);



export const gameNights = pgTable('game_nights', {
  eventSetup: jsonb('event_setup').$type<import('@podyguard/shared').InvitationEventSetup>(),
  invitees: jsonb('invitees').$type<import('@podyguard/shared').NightInvitee[]>().notNull().default([]),
  id: uuid('id').defaultRandom().primaryKey(),
  playgroupId: uuid('playgroup_id').notNull().references(() => playgroups.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  timeZone: text('time_zone').notNull(),
  location: text('location').notNull(),
  seatTarget: integer('seat_target').notNull(),
  agreement: jsonb('agreement').$type<{ pace?: 'relaxed' | 'focused'; durationMinutes?: number; notes?: string }>().notNull().default({}),
  cancelled: boolean('cancelled').notNull().default(false),
  eventJoinCode: text('event_join_code'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, table => [index('game_nights_playgroup_idx').on(table.playgroupId)]);
export const gameNightRsvps = pgTable('game_night_rsvps', {
  guestProfileId: uuid('guest_profile_id'),
  nightId: uuid('night_id').notNull().references(() => gameNights.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  displayName: text('display_name').notNull(),
  response: text('response').$type<'yes' | 'maybe' | 'no'>().notNull(),
}, table => [uniqueIndex('game_night_rsvp_unique').on(table.nightId, table.tokenHash)]);

export const eventTrackers = pgTable('event_trackers', {
  context: text('context').primaryKey(),
  id: uuid('id').notNull().unique(),
  gameId: uuid('game_id').notNull(),
  eventId: uuid('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
  readToken: text('read_token').notNull(),
  monitorShared: boolean('monitor_shared').notNull().default(false),
  ownerId: text('owner_id').notNull(),
  ownerName: text('owner_name').notNull(),
  deviceId: text('device_id').notNull(),
  generation: integer('generation').notNull(),
  revision: integer('revision').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  history: jsonb('history').$type<{ present: Record<string, unknown>; past: Record<string, unknown>[] }>().notNull(),
  transfer: jsonb('transfer').$type<{ id: string; ownerId: string; name: string; deviceId: string; requestedAt: number }>(),
});
export const linkTransfers = pgTable('link_transfers', {
  id: uuid('id').primaryKey(),
  sendTokenHash: text('send_token_hash').notNull(),
  receiveTokenHash: text('receive_token_hash').notNull(),
  destination: text('destination'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, table => [index('link_transfers_expiry_idx').on(table.expiresAt)]);
