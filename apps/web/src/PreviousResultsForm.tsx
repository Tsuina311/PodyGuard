import { useEffect, useState } from 'react';
import { validPreviousResults, type PreviousResults } from '@podyguard/shared';
import { savePreviousResults } from './api';
import { Button } from './ui/Button';

const fields = [
  ['gamesPlayed', 'Games played'], ['wins', 'Wins'], ['losses', 'Losses'], ['draws', 'Draws'],
] as const;

export function PreviousResultsForm({ token, saved, refresh }: {
  token: string;
  saved?: PreviousResults;
  refresh: () => Promise<void>;
}) {
  const [values, setValues] = useState({
    gamesPlayed: saved?.gamesPlayed.toString() ?? '',
    wins: saved?.wins.toString() ?? '',
    losses: saved?.losses.toString() ?? '',
    draws: saved?.draws.toString() ?? '0',
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [removing, setRemoving] = useState(false);
  useEffect(() => {
    setValues({
      gamesPlayed: saved?.gamesPlayed.toString() ?? '',
      wins: saved?.wins.toString() ?? '',
      losses: saved?.losses.toString() ?? '',
      draws: saved?.draws.toString() ?? '0',
    });
    setRemoving(false);
  }, [saved?.gamesPlayed, saved?.wins, saved?.losses, saved?.draws]);
  const results = {
    gamesPlayed: Number(values.gamesPlayed), wins: Number(values.wins),
    losses: Number(values.losses), draws: Number(values.draws),
  };
  const complete = Object.values(values).every(value => value !== '');
  const valid = complete && validPreviousResults(results);

  async function save(next: PreviousResults | null) {
    setBusy(true);
    try {
      await savePreviousResults(token, next);
      await refresh();
      setRemoving(false);
      if (!next) setValues({ gamesPlayed: '', wins: '', losses: '', draws: '0' });
      setMessage(next ? 'Previous results saved.' : 'Previous totals removed. Deck and file results count again.');
    } catch {
      setMessage('Could not update your history. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p>Enter all games played before PodyGuard, including any you import by deck or file. Those details only count separately if you remove these totals.</p>
      <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-4" disabled={busy}>
        {fields.map(([field, label]) => (
          <label key={field} className="text-muted text-xs">{label}
            <input type="number" min={0} step={1} max={1000000} inputMode="numeric"
              value={values[field]} placeholder="0"
              className="mt-1 h-11 w-full rounded-lg border border-muted/30 bg-void px-3 text-base text-ink"
              onChange={event => {
                setValues({ ...values, [field]: event.target.value });
                setRemoving(false);
                setMessage('');
              }} />
          </label>
        ))}
      </fieldset>
      {saved?.gamesPlayed === 0 && Object.values(values).every(value => value === '0')
        ? <p>All previous results are now counted in PodyGuard. File and deck details remain separate.</p>
        : complete && (valid
        ? <p className="text-neon">{Math.round(100 * results.wins / results.gamesPlayed)}% previous win rate</p>
        : <p role="alert">Enter 1 to 1,000,000 games. Whole wins, losses and draws must add up to games played.</p>)}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="neon" disabled={!valid || busy} onClick={() => void save(results)}>
          {saved ? 'Update totals' : 'Save previous results'}
        </Button>
        {saved && <Button size="sm" variant="ghost" disabled={busy}
          onClick={() => removing ? void save(null) : setRemoving(true)}>
          {removing ? 'Confirm removal' : 'Remove totals'}
        </Button>}
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
