import { ApiError, loadAccountSession, recordLocalPlaygroupGame } from './api';
import { readStored, removeStored, storedKeys, writeStored } from './device-storage';

type Game = Parameters<typeof recordLocalPlaygroupGame>[2];
const prefix = 'podyguard.pending-game.';
export const historyChanged = 'podyguard:history-changed';
const rejected = new Set<string>();
export function historyFailed() {
  const account = loadAccountSession()?.account;
  return !!account && pendingKeys(account.id).some(key => rejected.has(key));
}
const uploading = new Set<string>();

function pendingKeys(id: string) {
  return storedKeys().filter(key => key.startsWith(prefix + id + '.'));
}

export function pendingGames() {
  const account = loadAccountSession()?.account;
  return account ? pendingKeys(account.id).length : 0;
}

export function queueGame(owner: string, playgroupId: string, game: Game) {
  const key = prefix + owner + '.' + game.clientGameId;
  // Never persist a bearer token. Only this account can flush its pending games.
  if (!readStored(key)) writeStored(key, JSON.stringify({ playgroupId, game }));
  void syncGames();
}

export async function syncGames() {
  const session = loadAccountSession();
  if (!session || !navigator.onLine) return;
  for (const key of pendingKeys(session.account.id)) {
    if (uploading.has(key) || loadAccountSession()?.account.id !== session.account.id) continue;
    uploading.add(key);
    try {
      const raw = readStored(key);
      if (!raw) continue;
      const { playgroupId, game } = JSON.parse(raw) as { playgroupId: string; game: Game };
      const response = await recordLocalPlaygroupGame(session.token, playgroupId, game);
      if (!response.gameRecord?.id) continue;
      rejected.delete(key);
      removeStored(key);
      window.dispatchEvent(new Event(historyChanged));
    } catch (error) {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500 && ![408, 429].includes(error.status)) {
        rejected.add(key);
        window.dispatchEvent(new Event(historyChanged));
      }
      // Retain the original game ID and completion time for the next attempt.
    } finally {
      uploading.delete(key);
    }
  }
}

export function watchQuickHistory() {
  const retry = () => {
    if (!document.hidden && storedKeys().some(key => key.startsWith(prefix))) void syncGames();
  };
  retry();
  window.addEventListener('online', retry);
  window.addEventListener('focus', retry);
  document.addEventListener('visibilitychange', retry);
  const timer = window.setInterval(retry, 60000);
  return () => {
    window.removeEventListener('online', retry);
    window.removeEventListener('focus', retry);
    document.removeEventListener('visibilitychange', retry);
    window.clearInterval(timer);
  };
}
