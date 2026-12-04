import { describe, expect, it } from 'vitest';
import {
  addLimitedTimerSeconds,
  assertLimitedRoundInvariant,
  calculateLimitedStandings,
  deterministicDraftSeats,
  draftPackDirection,
  limitedTimerRemainingSeconds,
  pairLimitedRound,
  pauseLimitedTimer,
  resumeLimitedTimer,
  startLimitedTimer,
  validateLimitedCohortSize,
  type LimitedMatch,
  type LimitedPairingParticipant,
} from './limited';

const people = (
  count: number,
): Array<LimitedPairingParticipant & { displayName: string }> =>
  Array.from({ length: count }, (_, index) => ({
    participantId: `p${index + 1}`,
    displayName: `Player ${index + 1}`,
  }));

function completed(
  id: string,
  roundNumber: number,
  position: number,
  playerAId: string,
  playerBId: string,
  outcome: 'PLAYER_A_WIN' | 'PLAYER_B_WIN' | 'DRAW' | 'DOUBLE_LOSS',
): LimitedMatch {
  return {
    id,
    roundNumber,
    position,
    playerAId,
    playerBId,
    status: 'COMPLETED',
    bestOf: 1,
    outcome,
  };
}

describe('Limited mode configuration and draft seating', () => {
  it("enforces each draft format's supported player range", () => {
    expect(() => validateLimitedCohortSize('BOOSTER_DRAFT', 8)).not.toThrow();
    expect(() => validateLimitedCohortSize('BOOSTER_DRAFT', 7)).toThrow(/target cohort of 8/);
    expect(() =>
      validateLimitedCohortSize('BOOSTER_DRAFT', 7, {
        allowUndersizedLaunch: true,
      }),
    ).not.toThrow();
    expect(() => validateLimitedCohortSize('BOOSTER_DRAFT', 1, { allowUndersizedLaunch: true })).toThrow(/at least 6/);
    expect(() => validateLimitedCohortSize('BOOSTER_DRAFT', 9)).toThrow(/at most 8/);
    expect(() => validateLimitedCohortSize('PICK_TWO_DRAFT', 4)).not.toThrow();
    expect(() => validateLimitedCohortSize('PICK_TWO_DRAFT', 7, { preferredCohortSize: 7 })).not.toThrow();
    expect(() => validateLimitedCohortSize('PICK_TWO_DRAFT', 8)).toThrow(/at most 7/);
    expect(() => validateLimitedCohortSize('WINSTON_DRAFT', 2)).not.toThrow();
    expect(() => validateLimitedCohortSize('WINSTON_DRAFT', 3)).toThrow(/at most 2/);
    expect(() => validateLimitedCohortSize('BOOSTER_DRAFT', 4, { allowUndersizedLaunch: true })).toThrow(/at least 6/);
    expect(() => validateLimitedCohortSize('SEALED', 4)).not.toThrow();
    expect(() => validateLimitedCohortSize('SEALED', 3)).toThrow(/at least 4/);
  });

  it('assigns stable one-based draft seats', () => {
    expect(deterministicDraftSeats(['c', 'a', 'b'])).toEqual([
      { participantId: 'c', seat: 1 },
      { participantId: 'a', seat: 2 },
      { participantId: 'b', seat: 3 },
    ]);
  });

  it('documents left/right/left pack direction', () => {
    expect([
      draftPackDirection(1),
      draftPackDirection(2),
      draftPackDirection(3),
    ]).toEqual(['LEFT', 'RIGHT', 'LEFT']);
  });
});

describe('Limited pairings', () => {
  it.each([['WINSTON_DRAFT', 2], ['PICK_TWO_DRAFT', 4], ['PICK_TWO_DRAFT', 5], ['PICK_TWO_DRAFT', 6], ['PICK_TWO_DRAFT', 7], ['BOOSTER_DRAFT', 6], ['BOOSTER_DRAFT', 7], ['BOOSTER_DRAFT', 8]] as const)('pairs every player exactly once in %s with %i players', (mode, count) => {
    validateLimitedCohortSize(mode, count, { preferredCohortSize: count });
    const round = pairLimitedRound({
      sessionId: 'small-pod', mode, roundNumber: 1,
      participants: people(count).map((person, index) => ({ ...person, draftSeat: index + 1 })),
      previousMatches: [], bestOf: 3,
    });
    expect(() => assertLimitedRoundInvariant(round)).not.toThrow();
    const roster = round.matches.flatMap(match => [match.playerAId, ...(match.playerBId ? [match.playerBId] : [])]);
    expect([...roster].sort()).toEqual(people(count).map(person => person.participantId).sort());
    expect(round.matches.filter(match => !match.playerBId)).toHaveLength(count % 2);
    if (mode === 'BOOSTER_DRAFT' && count % 2 === 0) {
      expect(round.matches.map(match => [match.playerAId, match.playerBId])).toEqual(
        Array.from({ length: count / 2 }, (_, index) => ['p' + (index + 1), 'p' + (index + 1 + count / 2)]),
      );
    }
  });

  it('creates deterministic Traditional Draft pairings', () => {
    const input = {
      sessionId: 's1',
      mode: 'BOOSTER_DRAFT' as const,
      roundNumber: 1,
      participants: people(8),
      previousMatches: [],
      bestOf: 3 as const,
    };
    expect(pairLimitedRound(input)).toEqual(pairLimitedRound(input));
    const round = pairLimitedRound(input);
    expect(round.matches).toHaveLength(4);
    expect(() => assertLimitedRoundInvariant(round)).not.toThrow();
  });

  it('pairs opposite Traditional Draft seats before using Swiss records', () => {
    const participants = people(8).reverse().map((person) => ({
      ...person, draftSeat: Number(person.participantId.slice(1)),
    }));
    const input = {
      sessionId: 'across-table', mode: 'BOOSTER_DRAFT' as const, roundNumber: 1,
      participants, previousMatches: [], bestOf: 3 as const,
    };
    const matches = pairLimitedRound(input).matches;
    expect(matches.map((match) => [match.playerAId, match.playerBId])).toEqual([
      ['p1', 'p5'], ['p2', 'p6'], ['p3', 'p7'], ['p4', 'p8'],
    ]);
    const swiss = pairLimitedRound({
      ...input, roundNumber: 2,
      previousMatches: matches.map((match) => ({ ...match, status: 'COMPLETED', outcome: 'PLAYER_A_WIN' })),
    });
    const firstRoundWinners = new Set(matches.map((match) => match.playerAId));
    expect(swiss.matches.every((match) =>
      firstRoundWinners.has(match.playerAId) === firstRoundWinners.has(match.playerBId!),
    )).toBe(true);

    const dropped = pairLimitedRound({
      ...input,
      participants: participants.map((person) => ({ ...person, dropped: person.participantId === 'p5' })),
    });
    expect(dropped.matches.map((match) => [match.playerAId, match.playerBId])).toEqual([
      ['p2', 'p6'], ['p3', 'p7'], ['p4', 'p8'], ['p1', undefined],
    ]);
  });

  it('pairs Pick-Two from seats: diagonals, then the other two opponents', () => {
    const seated = people(4).map((person, index) => ({
      ...person,
      draftSeat: index + 1,
    }));
    const first = pairLimitedRound({
      sessionId: 'pick-two',
      mode: 'PICK_TWO_DRAFT',
      roundNumber: 1,
      participants: seated,
      previousMatches: [],
      bestOf: 1,
    });
    expect(
      first.matches.map((match) => [match.playerAId, match.playerBId]),
    ).toEqual([
      ['p1', 'p3'],
      ['p2', 'p4'],
    ]);
    const third = pairLimitedRound({
      sessionId: 'pick-two',
      mode: 'PICK_TWO_DRAFT',
      roundNumber: 3,
      participants: seated,
      previousMatches: [],
      bestOf: 1,
    });
    expect(
      third.matches.map((match) => [match.playerAId, match.playerBId]),
    ).toEqual([
      ['p1', 'p4'],
      ['p2', 'p3'],
    ]);
  });

  it('avoids a rematch whenever an alternative complete pairing exists', () => {
    const previous = [
      completed('m1', 1, 1, 'p1', 'p2', 'PLAYER_A_WIN'),
      completed('m2', 1, 2, 'p3', 'p4', 'PLAYER_A_WIN'),
    ];
    const round = pairLimitedRound({
      sessionId: 'sealed',
      mode: 'SEALED',
      roundNumber: 2,
      participants: people(4),
      previousMatches: previous,
      bestOf: 1,
    });
    const keys = round.matches.map((match) =>
      [match.playerAId, match.playerBId].sort().join('|'),
    );
    expect(keys).not.toContain('p1|p2');
    expect(keys).not.toContain('p3|p4');
  });

  it('assigns exactly one bye for odd fields', () => {
    const round = pairLimitedRound({
      sessionId: 'sealed',
      mode: 'SEALED',
      roundNumber: 1,
      participants: people(5),
      previousMatches: [],
      bestOf: 1,
    });
    expect(round.matches.filter((match) => match.outcome === 'BYE')).toHaveLength(
      1,
    );
    expect(() => assertLimitedRoundInvariant(round)).not.toThrow();
  });

  it('does not repeat a bye while an active participant has none', () => {
    const first = pairLimitedRound({
      sessionId: 'sealed',
      mode: 'SEALED',
      roundNumber: 1,
      participants: people(5),
      previousMatches: [],
      bestOf: 1,
    });
    const previous = first.matches.map((match) =>
      match.outcome === 'BYE'
        ? match
        : {
            ...match,
            status: 'COMPLETED' as const,
            outcome: 'PLAYER_A_WIN' as const,
          },
    );
    const firstBye = first.matches.find((match) => match.outcome === 'BYE')!
      .playerAId;
    const second = pairLimitedRound({
      sessionId: 'sealed',
      mode: 'SEALED',
      roundNumber: 2,
      participants: people(5),
      previousMatches: previous,
      bestOf: 1,
    });
    expect(
      second.matches.find((match) => match.outcome === 'BYE')?.playerAId,
    ).not.toBe(firstBye);
  });

  it('excludes dropped participants from future rounds', () => {
    const participants = people(6).map((participant) =>
      participant.participantId === 'p3'
        ? { ...participant, dropped: true }
        : participant,
    );
    const round = pairLimitedRound({
      sessionId: 'sealed',
      mode: 'SEALED',
      roundNumber: 2,
      participants,
      previousMatches: [],
      bestOf: 1,
    });
    expect(
      round.matches.flatMap((match) => [
        match.playerAId,
        match.playerBId,
      ]),
    ).not.toContain('p3');
  });

  it('preserves pairing invariants across varied fields and histories', () => {
    for (let size = 2; size <= 16; size += 1) {
      const participants = people(size);
      let history: LimitedMatch[] = [];
      for (let roundNumber = 1; roundNumber <= 5; roundNumber += 1) {
        const active = participants.map((participant, index) => ({
          ...participant,
          dropped:
            roundNumber > 2 &&
            size > 4 &&
            (index + roundNumber * 3) % 17 === 0,
        }));
        const round = pairLimitedRound({
          sessionId: `property-${size}`,
          mode: 'SEALED',
          roundNumber,
          participants: active,
          previousMatches: history,
          bestOf: roundNumber % 2 === 0 ? 3 : 1,
        });
        expect(() => assertLimitedRoundInvariant(round)).not.toThrow();
        const expectedPlayers = active.filter((participant) => !participant.dropped);
        expect(
          round.matches.flatMap((match) => [
            match.playerAId,
            ...(match.playerBId ? [match.playerBId] : []),
          ]),
        ).toHaveLength(expectedPlayers.length);
        history = [
          ...history,
          ...round.matches.map((match) =>
            match.outcome === 'BYE'
              ? match
              : {
                  ...match,
                  status: 'COMPLETED' as const,
                  outcome:
                    (roundNumber + match.position) % 5 === 0
                      ? ('DRAW' as const)
                      : ('PLAYER_A_WIN' as const),
                },
          ),
        ];
      }
    }
  });
});

describe('Limited standings and timers', () => {
  it('scores wins, draws, double losses, and byes explainably', () => {
    const matches: LimitedMatch[] = [
      completed('m1', 1, 1, 'p1', 'p2', 'PLAYER_A_WIN'),
      completed('m2', 1, 2, 'p3', 'p4', 'DRAW'),
      completed('m3', 2, 1, 'p1', 'p3', 'DOUBLE_LOSS'),
      {
        id: 'bye',
        roundNumber: 2,
        position: 2,
        playerAId: 'p4',
        status: 'COMPLETED',
        bestOf: 1,
        outcome: 'BYE',
      },
    ];
    const standings = calculateLimitedStandings(people(4), matches);
    expect(standings.find((standing) => standing.participantId === 'p1')).toMatchObject({
      matchWins: 1,
      matchLosses: 1,
      points: 3,
    });
    expect(standings.find((standing) => standing.participantId === 'p3')).toMatchObject({
      draws: 1,
      matchLosses: 1,
      points: 1,
    });
    expect(standings.find((standing) => standing.participantId === 'p4')).toMatchObject({
      draws: 1,
      byes: 1,
      points: 4,
    });
  });

  it('breaks a points tie with the wins defeated opponents had entering their match', () => {
    const standings = calculateLimitedStandings(people(8), [
      completed('strong-win', 3, 1, 'p8', 'p7', 'PLAYER_A_WIN'),
      completed('first-win', 1, 1, 'p1', 'p2', 'PLAYER_A_WIN'),
      completed('opponent-win1', 1, 2, 'p7', 'p3', 'PLAYER_A_WIN'),
      completed('opponent-win2', 2, 1, 'p7', 'p4', 'PLAYER_A_WIN'),
      completed('weak-loss', 2, 2, 'p1', 'p5', 'PLAYER_B_WIN'),
      completed('strong-loss', 1, 3, 'p8', 'p6', 'PLAYER_B_WIN'),
    ]);
    expect(standings.find((row) => row.participantId === 'p7')?.rank).toBe(1);
    const first = standings.find((row) => row.participantId === 'p1')!;
    const strong = standings.find((row) => row.participantId === 'p8')!;
    expect(first).toMatchObject({ points: 3, strengthOfWins: 0 });
    expect(strong).toMatchObject({ points: 3, strengthOfWins: 2 });
    expect(strong.rank).toBeLessThan(first.rank);
  });

  it('uses match-win percentage before opponent percentage', () => {
    const standings = calculateLimitedStandings(people(4), [
      completed('m1', 1, 1, 'p1', 'p3', 'PLAYER_A_WIN'),
      completed('m2', 2, 1, 'p1', 'p4', 'PLAYER_B_WIN'),
      {
        id: 'bye',
        roundNumber: 1,
        position: 2,
        playerAId: 'p2',
        status: 'COMPLETED',
        bestOf: 1,
        outcome: 'BYE',
      },
    ]);
    const p2 = standings.findIndex(
      (standing) => standing.participantId === 'p2',
    );
    const p1 = standings.findIndex(
      (standing) => standing.participantId === 'p1',
    );
    expect(standings[p2]).toMatchObject({
      participantId: 'p2',
      points: 3,
      matchWinPercentage: 1,
    });
    expect(
      standings.find((standing) => standing.participantId === 'p1'),
    ).toMatchObject({ points: 3, matchWinPercentage: 0.5 });
    expect(p2).toBeLessThan(p1);
  });

  it('keeps countdown state authoritative across pause, resume, and added time', () => {
    const timer = startLimitedTimer(
      'DECKBUILDING',
      600,
      '2026-01-01T00:00:00.000Z',
    );
    expect(
      limitedTimerRemainingSeconds(timer, '2026-01-01T00:02:00.000Z'),
    ).toBe(480);
    const paused = pauseLimitedTimer(
      timer,
      '2026-01-01T00:02:00.000Z',
    );
    expect(
      limitedTimerRemainingSeconds(paused, '2026-01-01T01:00:00.000Z'),
    ).toBe(480);
    const extended = addLimitedTimerSeconds(paused, 60);
    const resumed = resumeLimitedTimer(
      extended,
      '2026-01-01T01:00:00.000Z',
    );
    expect(
      limitedTimerRemainingSeconds(resumed, '2026-01-01T01:00:00.000Z'),
    ).toBe(540);
  });
});
