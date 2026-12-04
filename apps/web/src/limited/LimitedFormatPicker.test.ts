import { describe, expect, it } from 'vitest';
import {
  defaultLimitedEventModeConfig,
  LIMITED_MODES,
} from '@podyguard/shared';
import {
  focusedHostLimitedConfig,
  limitedCohortSummary,
  limitedTimeBudget,
  selectExclusiveHostLimitedMode,
} from './LimitedFormatPicker';

describe('limited format picker helpers', () => {
  it('treats sealed as a 4-player Swiss 1v1 cohort', () => {
    expect(limitedCohortSummary('SEALED', 4)).toEqual({
      players: 4,
      pairing: 'swiss-1v1',
    });
  });

  it('selects exactly one host limited format like play mode', () => {
    const configs = LIMITED_MODES.map((mode) => ({
      ...defaultLimitedEventModeConfig(mode),
      enabled: false,
    }));
    const next = selectExclusiveHostLimitedMode(configs, 'SEALED');
    expect(next.filter((row) => row.enabled).map((row) => row.mode)).toEqual([
      'SEALED',
    ]);
    expect(focusedHostLimitedConfig(next)?.mode).toBe('SEALED');
  });
});

// The round clock covers a complete match, including all BO3 games.
it.each([['BOOSTER_DRAFT', 8, 230, 3], ['WINSTON_DRAFT', 2, 130, 1], ['SEALED', 4, 195, 3]] as const)(
  'estimates the full timer budget for %s', (mode, players, minutes, rounds) => {
    for (const matchStructure of ['BO1', 'BO3'] as const) {
      expect(limitedTimeBudget({ ...defaultLimitedEventModeConfig(mode), matchStructure }, players))
        .toEqual({ minutes, rounds });
    }
  },
);
