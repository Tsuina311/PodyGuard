import { createEvent } from './api';
import { readStored, removeStored, writeStored } from './device-storage';

// Persist the exact submitted setup, never the PIN or a session credential.
export type Creation = {
  key: string;
  name: string;
  tableCount: number;
  options: Omit<NonNullable<Parameters<typeof createEvent>[3]>, 'accountToken' | 'creationKey'>;
  attempted: boolean;
};

function storageKey(owner?: string) {
  return 'podyguard.create-once.v1.' + (owner ?? 'guest');
}

export function readCreation(owner?: string): Creation | null {
  try {
    const value = JSON.parse(readStored(storageKey(owner)) ?? 'null');
    return value && typeof value.key === 'string' && typeof value.name === 'string'
      && typeof value.tableCount === 'number' && value.options ? value : null;
  } catch {
    return null;
  }
}

export function rememberCreation(owner: string | undefined, creation: Creation) {
  writeStored(storageKey(owner), JSON.stringify(creation));
}

export function forgetCreation(owner: string | undefined, key: string) {
  if (readCreation(owner)?.key === key) removeStored(storageKey(owner));
}
