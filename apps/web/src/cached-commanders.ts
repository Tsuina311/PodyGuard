import type { CommanderSearchProfile } from '@podyguard/shared';
import { readStored, writeStored } from './device-storage';
import type { CommanderCandidate } from './scryfall';

const KEY = 'podyguard.commander-search-cache';
const LIMIT = 40;
type Entry = { profile: CommanderSearchProfile; partner?: string; card: CommanderCandidate };

function read(): Entry[] {
  try {
    const value = JSON.parse(readStored(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(entry =>
      typeof entry?.card?.name === 'string' && typeof entry.card.cardId === 'string' &&
      typeof entry.card.oracleText === 'string' && typeof entry.card.typeLine === 'string' &&
      Array.isArray(entry.card.keywords)) : [];
  } catch {
    return [];
  }
}

// A partner result is only valid for the primary and format used for that search.
export function cachedCommanders(query: string, profile: CommanderSearchProfile, partner?: string) {
  const needle = query.trim().toLocaleLowerCase();
  return read()
    .filter(entry => entry.profile === profile && entry.partner === partner &&
      entry.card.name.toLocaleLowerCase().includes(needle))
    .map(entry => entry.card);
}

export function rememberCommander(card: CommanderCandidate, profile: CommanderSearchProfile, partner?: string) {
  const others = read().filter(entry => entry.profile !== profile ||
    entry.partner !== partner || entry.card.oracleId !== card.oracleId);
  writeStored(KEY, JSON.stringify([{ profile, partner, card }, ...others].slice(0, LIMIT)));
}
