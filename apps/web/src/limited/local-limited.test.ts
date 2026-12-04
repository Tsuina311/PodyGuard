import { afterEach, expect, it } from 'vitest';
import { defaultLimitedTablePlan } from '@podyguard/shared';
import { removeStored } from '../device-storage';
import {
  defaultLocalLimitedConfig, createLocalLimitedSession,
  launchLocalLimitedSession, finishLocalDraft, startLocalLimitedRound,
  saveLocalLimitedConfig, loadLocalLimitedConfig,
} from './local-limited';

afterEach(() => {
  removeStored('podyguard.limited.local.config');
  removeStored('podyguard.limited.local.session');
});

it('keeps eight players as the default Traditional Draft pod', () => {
  expect(defaultLocalLimitedConfig('BOOSTER_DRAFT').playerCount).toBe(8);
});

it.each([['WINSTON_DRAFT', 2, 1], ['PICK_TWO_DRAFT', 4, 3], ['PICK_TWO_DRAFT', 5, 3], ['PICK_TWO_DRAFT', 6, 3], ['PICK_TWO_DRAFT', 7, 3], ['BOOSTER_DRAFT', 6, 3], ['BOOSTER_DRAFT', 7, 3], ['BOOSTER_DRAFT', 8, 3]] as const)('restores and creates %s with %i players', (mode, count, rounds) => {
  saveLocalLimitedConfig({
    ...defaultLocalLimitedConfig(mode), playerCount: count,
    tablePlan: defaultLimitedTablePlan(count, true),
  });
  const restored = loadLocalLimitedConfig();
  expect(restored.playerCount).toBe(count);
  expect(restored.tablePlan?.draft[0]?.seats).toBe(count);
  const session = createLocalLimitedSession(restored);
  expect(session.participants).toHaveLength(count);
  expect(session.totalRounds).toBe(rounds);
});


it('resets an obsolete small Traditional Draft setup to the recommended eight-player plan', () => {
  saveLocalLimitedConfig({ ...defaultLocalLimitedConfig('BOOSTER_DRAFT'), playerCount: 4,
    tablePlan: defaultLimitedTablePlan(4, true) });
  const restored = loadLocalLimitedConfig();
  expect(restored.playerCount).toBe(8);
  expect(restored.tablePlan?.draft[0]?.seats).toBe(8);
});


it('takes a Winston pod through drafting, deckbuilding and its single match', () => {
  const drafted = launchLocalLimitedSession(createLocalLimitedSession(defaultLocalLimitedConfig('WINSTON_DRAFT')));
  expect(drafted.status).toBe('DRAFTING');
  const built = finishLocalDraft(drafted);
  expect(built.status).toBe('DECKBUILDING');
  const playing = startLocalLimitedRound(built);
  expect(playing.status).toBe('ROUND_ACTIVE');
  expect(playing.totalRounds).toBe(1);
  expect(playing.rounds[0]?.matches).toHaveLength(1);
  expect(playing.rounds[0]?.matches[0]?.playerBId).toBeDefined();
});
