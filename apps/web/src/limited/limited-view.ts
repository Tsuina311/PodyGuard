import {
  draftTableLabel,
  limitedTimerRemainingSeconds,
  type EventSnapshot,
  type LimitedMatch,
  type LimitedMode,
  type PublicLimitedSession,
  type PublicParticipant,
} from '@podyguard/shared';

export const LIMITED_MODE_LABELS: Record<LimitedMode, string> = {
  BOOSTER_DRAFT: 'Traditional Draft',
  WINSTON_DRAFT: 'Winston Draft',
  PICK_TWO_DRAFT: 'Pick-Two Draft',
  SEALED: 'Sealed',
};

export function limitedSeatingDestination(snapshot: EventSnapshot, session: PublicLimitedSession | undefined, participantId?: string): string | null {
  if (!session) return null;
  const tables = session.draftTableIds.flatMap(id => {
    const table = snapshot.tables.find(table => table.id === id);
    return table ? [table] : [];
  });
  if (session.mode === 'SEALED') {
    const seat = session.participants.find(person => person.participantId === participantId)?.draftSeat;
    if (seat) {
      let remaining = seat;
      for (const table of tables) {
        remaining -= table.area?.seats ?? session.participants.length;
        if (remaining <= 0) return table.label;
      }
    }
    return [...new Set(tables.map(table => table.label))].join(' + ') || null;
  }
  return [...new Set(tables.map(draftTableLabel).filter(Boolean))].join(' + ') || null;
}

export function limitedSessionInProgress(session: PublicLimitedSession): boolean {
  return session.status !== 'COMPLETED' && session.status !== 'CANCELLED';
}

export function activeLimitedSession(
  snapshot: EventSnapshot | null,
  participantId: string | undefined,
): PublicLimitedSession | undefined {
  if (!participantId) return undefined;
  const sessions = snapshot?.limitedSessions ?? [];
  const includesParticipant = (session: PublicLimitedSession) =>
    session.participants.some(
      (participant) =>
        participant.participantId === participantId &&
        participant.status !== 'DROPPED',
    );
  return (
    sessions.find(
      (session) =>
        limitedSessionInProgress(session) && includesParticipant(session),
    ) ??
    [...sessions]
      .reverse()
      .find(
        (session) =>
          session.status === 'COMPLETED' && includesParticipant(session),
      )
  );
}

export function limitedPhaseProgress(session: PublicLimitedSession): string | null {
  const seating = session.status === 'SEATING';
  if (!seating && session.status !== 'DRAFTING' && session.status !== 'DECKBUILDING') return null;

  const active = session.participants.filter((person) => person.status !== 'DROPPED');
  const waiting = active.filter((person) =>
    seating ? !person.seated : !session.phaseAcks?.includes(person.participantId),
  );
  const label = seating ? 'seated' : session.status === 'DECKBUILDING' ? 'decks ready' : 'done';
  const progress = `${active.length - waiting.length} / ${active.length} ${label}`;
  return waiting.length > 0
    ? `${progress} · waiting for ${waiting.map((person) => person.displayName).join(', ')}`
    : progress;
}

export function currentLimitedMatch(
  session: PublicLimitedSession | undefined,
  participantId: string | undefined,
): LimitedMatch | undefined {
  if (!session || !participantId) return undefined;
  return session.rounds
    .find((round) => round.number === session.currentRound)
    ?.matches.find(
      (match) =>
        match.playerAId === participantId ||
        match.playerBId === participantId,
    );
}

export function participantName(
  session: PublicLimitedSession,
  participantId: string | undefined,
): string {
  if (!participantId) return 'Bye';
  return (
    session.participants.find(
      (participant) => participant.participantId === participantId,
    )?.displayName ?? 'Unknown player'
  );
}

export function queuedParticipants(
  snapshot: Pick<EventSnapshot, 'participants'> | null,
  mode: LimitedMode,
): PublicParticipant[] {
  return (snapshot?.participants ?? []).filter(
    (participant) => participant.limitedQueueMode === mode,
  );
}

export function formatLimitedTimer(
  timer: PublicLimitedSession['timer'],
  now: string,
): string {
  if (!timer) return '--:--';
  const seconds = limitedTimerRemainingSeconds(timer, now);
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function scoreForOutcome(
  outcome: Exclude<LimitedMatch['outcome'], 'BYE' | undefined>,
  bestOf: 1 | 3 | 5,
): { playerAGameWins: number; playerBGameWins: number } {
  const wins = bestOf === 1 ? 1 : 2;
  if (outcome === 'PLAYER_A_WIN') {
    return { playerAGameWins: wins, playerBGameWins: 0 };
  }
  if (outcome === 'PLAYER_B_WIN') {
    return { playerAGameWins: 0, playerBGameWins: wins };
  }
  return { playerAGameWins: 0, playerBGameWins: 0 };
}
