import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { GuestClaimPreview, GuestProfile } from '@podyguard/shared';
import { request, type StoredAccountSession } from './api';
import { Button } from './ui/Button';
import { JoinQr } from './ui/JoinQr';
import { Panel } from './ui/Panel';
import { gameOutcome } from './history/PlayerTile';

function post<T>(path: string, token: string, body: object) {
  return request<T>(path, {
    method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(body),
  });
}

export function GuestInvite({ guest, token }: { guest: GuestProfile; token: string }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  if (guest.linkedUserAccountId) return <p className="text-xs text-neon">Linked · Games sync to this player's account</p>;

  async function generate() {
    setBusy(true);
    setNote('');
    try {
      const { code } = await post<{ code: string }>(
        '/playgroups/' + guest.playgroupId + '/guests/' + guest.id + '/invite', token, {},
      );
      const link = new URL(location.href);
      link.search = '';
      link.hash = '/history?guest=' + guest.id + '&claim=' + code;
      setUrl(link.href);
    } catch {
      setNote('Could not create a link. Refresh to check whether the player already linked their account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 text-xs">
      <p className="text-muted">Share only with {guest.displayName}. The first account to claim gets this player’s past and future games.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="neon" disabled={busy} onClick={generate}>
          {url ? 'Replace link' : 'Share player profile'}
        </Button>
        <Button type="button" size="sm" variant="glass" onClick={() => {
          location.hash = '/history?guest=' + guest.id;
          window.scrollTo(0, 0);
        }}>This is me</Button>
      </div>
      {url && <>
        <JoinQr value={url} title={'Claim ' + guest.displayName} />
        <p>Single use · Valid for 24 hours. Creating a new link cancels the last one.</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" type="button" variant="glass" onClick={async () => {
            try { await navigator.clipboard.writeText(url); setNote('Link copied.'); }
            catch { setNote('Select and copy the link below.'); }
          }}>Copy link</Button>
          {typeof navigator.share === 'function' && <Button size="sm" type="button" variant="glass"
            onClick={() => void navigator.share({ title: 'Claim your PodyGuard history', url }).catch(() => setNote('Use Copy link to share manually.'))}>Share</Button>}
        </div>
        <input readOnly aria-label="Private claim link" className="w-full rounded-lg bg-void p-2" value={url} onFocus={e => e.target.select()} />
      </>}
      <p role="status">{note}</p>
    </div>
  );
}

export function ClaimPanel({ session, refresh }: { session: StoredAccountSession; refresh: () => Promise<void> }) {
  const [params] = useSearchParams();
  const guestProfileId = params.get('guest');
  const code = params.get('claim') ?? undefined;
  const navigate = useNavigate();
  const [review, setReview] = useState<GuestClaimPreview>();
  const [included, setIncluded] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!guestProfileId) return;
    let active = true;
    setBusy(false);
    setReview(undefined);
    setMessage('');
    setIncluded([]);
    void post<GuestClaimPreview>('/account/review-guest', session.token, { guestProfileId, code })
      .then(data => { if (active) setReview(data); })
      .catch(error => { if (active) setMessage(error.message || 'Ask the host for a new link.'); });
    return () => { active = false; };
  }, [guestProfileId, code, session.token, version]);

  if (!guestProfileId) return null;
  const previous = review?.previous;
  const remaining = previous && { ...previous };
  const eligible: string[] = [];
  for (const game of review?.games ?? []) {
    const field = game.result === 'WIN' ? 'wins' : game.result === 'LOSS' ? 'losses' : game.result === 'DRAW' ? 'draws' : null;
    if (!field || !remaining) continue;
    eligible.push(game.id);
    if (included.includes(game.id)) {
      remaining[field]--;
      remaining.gamesPlayed--;
    }
  }
  const invalid = remaining && Math.min(remaining.wins, remaining.losses, remaining.draws) < 0;
  const close = () => navigate('/history', { replace: true });
  async function claim() {
    if (!review) return;
    setBusy(true);
    try {
      await post('/account/claim-guest', session.token, { guestProfileId, code, revision: review.revision, included });
      close();
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not claim this history.');
      setBusy(false);
    }
  }
  return (
    <Panel title="Claim player history">
      <div className="space-y-3 text-sm">
        {review ? <>
          <p>Are you <strong>{review.guestName}</strong> in {review.playgroupName}?</p>
          <p>Link {review.games.length} new games and future results to <strong>{session.account.displayName}</strong>. Other participants will see your avatar in shared games.</p>
          <p className="font-mono text-xs text-neon">
            {review.games.filter(game => game.result === 'WIN').length} wins · {review.games.filter(game => game.result === 'LOSS').length} losses · {review.games.filter(game => game.result === 'DRAW').length} draws
          </p>
          {previous && remaining && eligible.length > 0 && <>
            <p>Which games are already in your manual totals? Checked results move from Previous history to PodyGuard. Your imported files and deck details stay private.</p>
            <div className="flex gap-2">
              <Button size="sm" variant="glass" onClick={() => setIncluded([])}>None</Button>
              <Button size="sm" variant="glass" onClick={() => setIncluded(eligible)}>All decided games</Button>
            </div>
            <p className="text-xs text-neon">Previous history · {previous.gamesPlayed} → {remaining.gamesPlayed} games ({remaining.wins}W / {remaining.losses}L / {remaining.draws}D)</p>
            {invalid && <p role="alert">Your selection exceeds your previous results.</p>}
          </>}
          <ul className="max-h-60 divide-y divide-muted/20 overflow-y-auto">
            {review.games.map(game => (
              <li key={game.id}>
                <label className="flex items-center gap-2 py-2">
                  {eligible.includes(game.id) && <input type="checkbox" className="size-5 shrink-0" checked={included.includes(game.id)}
                    onChange={e => setIncluded(e.target.checked ? [...included, game.id] : included.filter(id => id !== game.id))} />}
                  <span className="flex-1 text-xs">{new Date(game.date).toLocaleString()} · {game.mode} {game.commander}</span>
                  <span className={gameOutcome(game.result).color}>{gameOutcome(game.result).label}</span>
                </label>
              </li>
            ))}
          </ul>
          <Button size="sm" variant="neon" className="max-w-full whitespace-normal" disabled={busy || invalid} onClick={claim}>
            {included.length ? 'Claim and adjust previous totals' : 'Claim history'}
          </Button>
        </> : !message && <p>Loading player history…</p>}
        {message && <div role="alert">{message} <button className="text-neon underline" onClick={() => setVersion(v => v + 1)}>Refresh review</button></div>}
        <Button variant="ghost" disabled={busy} onClick={close}>Cancel</Button>
      </div>
    </Panel>
  );
}
