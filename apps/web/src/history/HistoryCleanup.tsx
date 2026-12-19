import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { GameRecord } from '@podyguard/shared';
import { request } from '../api';
import { pendingGames } from '../quick-history';
import { Button } from '../ui/Button';
import { GameHistoryRow, type HistoryViewer } from './GameHistoryList';

type Review = { games: GameRecord[]; hasTotals: boolean; revision: string };
const path = '/account/history/cleanup';

export function HistoryCleanup({ viewer, token, refresh }: {
  viewer: HistoryViewer;
  token: string;
  refresh: () => Promise<void>;
}) {
  const [review, setReview] = useState<Review>();
  const [selected, setSelected] = useState(new Set<string>());
  const [confirm, setConfirm] = useState<'selected' | 'all'>();
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [limit, setLimit] = useState(20);
  const headers = { Authorization: 'Bearer ' + token };
  const games = review?.games ?? [];
  const all = confirm === 'all';
  const podyguard = games.filter(game => game.source === 'PODYGUARD');
  const imports = games.filter(game => game.source !== 'PODYGUARD' && (all || selected.has(game.id)));

  function reset() {
    setReview(undefined);
    setSelected(new Set());
    setConfirm(undefined);
    setPhrase('');
    setLimit(20);
    setError('');
  }

  async function open() {
    reset();
    setBusy(true);
    setMessage('');
    try {
      setReview(await request<Review>(path, { headers }));
    } catch {
      setError('Could not load your history. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!review || !confirm || busy || (all && phrase !== 'DELETE')) return;
    setBusy(true);
    try {
      await request(path, {
        method: 'POST', headers,
        body: JSON.stringify({
          ids: all ? games.map(game => game.id) : [...selected],
          revision: review.revision, clearTotals: all, confirm: 'DELETE',
        }),
      });
      reset();
      setMessage(all ? 'Personal history cleared.' : 'Selected games removed from your history.');
      await refresh();
    } catch (caught) {
      reset();
      setError(caught instanceof Error ? caught.message : 'Reopen cleanup to check your history.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-danger/40 bg-void/50 p-3 text-sm" aria-label="Developer history cleanup">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs uppercase text-muted">Developer mode</span>
        {review ? <Button variant="ghost" size="sm" disabled={busy} onClick={reset}>Cancel</Button>
          : <Button variant="glass" size="sm" disabled={busy} onClick={open}>
            <Trash2 size={16} aria-hidden />Clean up history
          </Button>}
      </div>
      {review && <>
        <p>Remove games from your personal stats and history on all devices. Other players’ results and playgroup records stay unchanged.</p>
        {pendingGames() > 0 && <p className="text-warning">Pending uploads are excluded. They may add games later.</p>}
        {confirm ? (
          <div className="space-y-3 rounded-lg border border-danger/40 p-3">
            <p className="font-semibold">{all ? 'Clear your entire personal history?' : `Remove ${selected.size} selected ${selected.size === 1 ? 'game' : 'games'}?`}</p>
            {all && <p>This clears all {games.length} saved games from your personal history, including older games.</p>}
            {imports.length > 0 && <p>This permanently deletes {imports.length} imported {imports.length === 1 ? 'game' : 'games'}.</p>}
            {review.hasTotals && <p>{all ? 'Your manual results and imported deck totals will also be deleted.'
              : 'Manual results and deck totals stay unchanged. They may still count imported games.'}</p>}
            <p>This cannot be undone.</p>
            {all && <label className="block">Type DELETE to confirm
              <input autoComplete="off" className="mt-1 block h-11 w-full rounded-lg border border-muted/30 bg-void px-3 text-base"
                value={phrase} onChange={event => setPhrase(event.target.value)} />
            </label>}
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => { setConfirm(undefined); setPhrase(''); }}>Back</Button>
              <Button variant="danger" size="sm" disabled={busy || (all && phrase !== 'DELETE')} onClick={remove}>
                {all ? 'Confirm clear history' : 'Confirm removal'}
              </Button>
            </div>
          </div>
        ) : <>
          {games.length > 0 && <>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="glass" disabled={!podyguard.length}
                onClick={() => setSelected(new Set(podyguard.map(game => game.id)))}>
                Select PodyGuard ({podyguard.length})
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Deselect all</Button>
            </div>
            <ul className="max-h-[45dvh] space-y-2 overflow-y-auto overscroll-contain">
              {games.slice(0, limit).map((game, index) => (
                <li key={game.id} className="flex items-center">
                  <label className="grid min-h-11 w-10 shrink-0 cursor-pointer place-items-center">
                    <input type="checkbox" className="size-5 accent-neon" checked={selected.has(game.id)}
                      aria-label={`Select game ${index + 1}, ${new Date(game.endedAt ?? game.createdAt).toLocaleString()}`}
                      onChange={() => {
                        const next = new Set(selected);
                        if (!next.delete(game.id)) next.add(game.id);
                        setSelected(next);
                      }} />
                  </label>
                  <div className="min-w-0 flex-1"><GameHistoryRow record={game} viewer={viewer} /></div>
                </li>
              ))}
              {limit < games.length && <li><Button variant="ghost" block onClick={() => setLimit(limit + 20)}>Show older games</Button></li>}
            </ul>
            <Button block variant="danger" disabled={!selected.size} onClick={() => setConfirm('selected')}>
              Remove selected ({selected.size})
            </Button>
          </>}
          {games.length || review.hasTotals
            ? <Button block variant="ghost" className="text-danger" onClick={() => setConfirm('all')}>Clear entire history</Button>
            : <p>No history to remove.</p>}
        </>}
      </>}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert" className="text-danger">{error}</p>}
    </section>
  );
}
