import { createHash, randomBytes } from 'node:crypto';
import type { GuestClaimPreview } from '@podyguard/shared';
import { GuestProfileNotFoundError, type EventStore, type StoredUserAccount } from './event-store.js';
import { InvalidEventInputError } from './validation.js';
import { toPublicGuestProfile } from './playgroup-domain.js';

function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export async function inviteGuest(store: EventStore, playgroupId: string, guestId: string, now: Date) {
  const guest = await store.findGuestProfileById(guestId);
  if (!guest || guest.playgroupId !== playgroupId) throw new GuestProfileNotFoundError();
  const code = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  await store.issueGuestClaim(guest.id, digest(code), expiresAt);
  return { code, expiresAt: expiresAt.toISOString() };
}

export type ClaimRequest = {
  guestProfileId: string;
  code?: string;
  revision?: string;
  included?: string[];
};

export async function prepareClaim(store: EventStore, account: StoredUserAccount, input: ClaimRequest, now: Date) {
  const guest = await store.findGuestProfileById(input.guestProfileId);
  if (!guest || guest.archivedAt || guest.linkedUserAccountId) throw new GuestProfileNotFoundError();
  const group = await store.findPlaygroupById(guest.playgroupId);
  const proof = input.code ? digest(input.code) : null;
  if (!group || (proof ? guest.claimDigest !== proof || !guest.claimExpiresAt || guest.claimExpiresAt <= now
    : group.ownerUserId !== account.id)) throw new GuestProfileNotFoundError();

  const records = await store.listGameRecordsForIdentity({ guestProfileIds: [guest.id] });
  const games: GuestClaimPreview['games'] = [];
  for (const record of records) {
    if (record.source !== 'PODYGUARD' || record.playgroupId !== group.id) continue;
    const seat = record.participants.find(p => p.guestProfileId === guest.id);
    if (!seat || seat.resultType === 'BYE') continue;
    if (seat.userAccountId && seat.userAccountId !== account.id ||
        record.participants.some(p => p !== seat && (p.userAccountId === account.id || p.guestProfileId === guest.id))) {
      throw new InvalidEventInputError('This profile conflicts with another seat. Ask the host to review the saved player.');
    }
    // A signed-in event participant may already have this game in their own history.
    if (seat.userAccountId === account.id) continue;
    games.push({ id: record.id, date: record.endedAt.toISOString(), mode: record.gameMode,
      result: seat.resultType ?? 'COMPLETED_NO_WINNER', commander: seat.commanderNameSnapshot ?? undefined });
  }
  games.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const previous = account.previousResults ?? undefined;
  const revision = digest(JSON.stringify([account.id, guest.id, guest.displayName, games, previous]));
  const preview: GuestClaimPreview = {
    guestName: guest.displayName, playgroupName: group.name, games, previous, revision,
  };
  return { preview, proof, group };
}

export async function acceptClaim(store: EventStore, account: StoredUserAccount, input: ClaimRequest, now: Date) {
  const { preview, proof, group } = await prepareClaim(store, account, input, now);
  if (input.revision !== preview.revision) {
    throw new InvalidEventInputError('History changed. Reopen this link to review the latest games.');
  }
  const included = new Set(input.included);
  const previous = preview.previous;
  const adjusted = included.size && previous ? { ...previous } : undefined;
  if (adjusted) {
    for (const game of preview.games) {
      if (!included.delete(game.id)) continue;
      const field = game.result === 'WIN' ? 'wins' : game.result === 'LOSS' ? 'losses' : game.result === 'DRAW' ? 'draws' : null;
      if (!field || adjusted[field] < 1) throw new InvalidEventInputError('Selected results exceed your previous totals.');
      adjusted[field]--;
      adjusted.gamesPlayed--;
    }
  }
  if (included.size) throw new InvalidEventInputError('Check your previous results and selected games.');
  const guest = await store.claimGuest({
    accountId: account.id, playgroupId: group.id, guestId: input.guestProfileId,
    digest: proof, now, previous, adjusted,
  });
  return { guest: toPublicGuestProfile(guest) };
}
