import { readStored, removeStored, writeStored } from './device-storage';
import {
  LIMITED_MODES, validateTableLayouts, type AssassinPodSize, type TreacheryPodSize,
  type SeriesLength, type TableLayout, type LimitedEventModeConfig,
  type TournamentFormat, type EventOperationMode,
} from '@podyguard/shared';
import { CONSTRUCTED_BASE_MODES, type ConstructedBaseMode } from './match-config';

export type EventSetupDraft = {
  version: 1;
  creationKey?: string;
  formatTab: 'constructed' | 'limited';
  steps: { rules: boolean; mode: boolean; seats: boolean; limited: boolean; style: boolean };
  name: string;
  planInvitation: boolean;
  invitationStartsAt: string;
  invitationLocation: string;
  invitedGuestIds: string[] | null;
  tableCount: string;
  tableLayouts: TableLayout[] | null;
  allowThreePods: boolean;
  allowFivePods: boolean;
  hostBaseMode: ConstructedBaseMode;
  hostCommander: boolean;
  commanderPodSize: number;
  preferredPodSize: TreacheryPodSize;
  assassinPodSize: AssassinPodSize;
  multiplayerPodSize: number;
  lifetimeHours: string;
  tournamentFormat: TournamentFormat | null;
  operationMode: EventOperationMode;
  tournamentMatchSize: number;
  defaultBestOf: SeriesLength;
  finalBestOf: SeriesLength;
  swissRounds: string;
  limitedConfigs: LimitedEventModeConfig[];
  selectedPlaygroupId: string | null;
  showReturningSuggestions: boolean;
};

function draftKey(owner?: string) {
  return 'podyguard.event-setup-draft.v1.' + (owner ?? 'guest');
}

export function loadEventSetupDraft(owner?: string): EventSetupDraft | null {
  try {
    const draft = JSON.parse(readStored(draftKey(owner)) ?? 'null') as EventSetupDraft | null;
    if (draft?.version !== 1 || !['constructed', 'limited'].includes(draft.formatTab)
      || !draft.steps || typeof draft.planInvitation !== 'boolean'
      || (draft.invitedGuestIds !== null && !Array.isArray(draft.invitedGuestIds))
      || typeof draft.name !== 'string' || typeof draft.tableCount !== 'string'
      || !CONSTRUCTED_BASE_MODES.includes(draft.hostBaseMode)
      || !Array.isArray(draft.limitedConfigs) || !draft.limitedConfigs.length
      || !draft.limitedConfigs.every(config => LIMITED_MODES.includes(config.mode))
    ) return null;
    if (draft.tableLayouts) validateTableLayouts(draft.tableLayouts);
    for (const { tablePlan } of draft.limitedConfigs) {
      if (!tablePlan) continue;
      validateTableLayouts(tablePlan.play);
      if (tablePlan.draft.length) validateTableLayouts(tablePlan.draft);
    }
    return draft;
  } catch {
    return null;
  }
}

export function saveEventSetupDraft(owner: string | undefined, draft: EventSetupDraft): boolean {
  const key = draftKey(owner);
  const value = JSON.stringify(draft);
  writeStored(key, value);
  // Device storage can fall back to tab-only memory in private browsing.
  try {
    return localStorage.getItem(key) === value;
  } catch {
    return false;
  }
}

export function clearEventSetupDraft(owner?: string): void {
  removeStored(draftKey(owner));
}
