import { useState } from 'react';
import { commanderFromDeckLine, mythicKey, parseMythicStats, type DerivedStats, type MythicTotals } from '@podyguard/shared';
import { saveMythicTotals } from './api';
import { Button } from './ui/Button';

function recordText({ wins, losses, draws }: Pick<MythicTotals, 'wins' | 'losses' | 'draws'>) {
  const games = wins + losses + draws;
  return `${games} ${games === 1 ? 'game' : 'games'} · ${wins}W · ${losses}L · ${draws}D`;
}

export function MythicStatsPaste({ token, stats, refresh }: {
  token: string;
  stats: DerivedStats | null;
  refresh: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [format, setFormat] = useState<MythicTotals['format']>('commander');
  const [text, setText] = useState('');
  const [manual, setManual] = useState(false);
  const [counts, setCounts] = useState({ wins: '', losses: '', draws: '0' });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const parsed = parseMythicStats(text);
  const commander = (commanderFromDeckLine(name) ?? name).trim();
  const saved = stats?.mythicTotals ?? [];
  const values = { wins: Number(counts.wins), losses: Number(counts.losses), draws: Number(counts.draws) };
  const games = values.wins + values.losses + values.draws;
  const validCounts = Object.values(counts).every(value => value !== '') &&
    Object.values(values).every(n => Number.isInteger(n) && n >= 0) && games > 0 && games <= 1000000;
  const totals = manual ? (validCounts ? values : undefined) : parsed.totals;
  const preview = totals && commander ? { ...totals, commander, format } : undefined;
  const previous = preview && saved.find(row => mythicKey(row) === mythicKey(preview));
  const excluded = stats?.hasMythicGames && format === 'commander';

  async function update(row: MythicTotals, remove: boolean) {
    setBusy(true);
    setMessage('');
    try {
      await saveMythicTotals(token, row, remove);
      await refresh();
      setMessage(remove ? 'Removed historical totals.' : 'Saved historical totals.');
      if (!remove) {
        setName('');
        setText('');
        setCounts({ wins: '', losses: '', draws: '0' });
      }
    } catch {
      setMessage('Could not update totals. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p>Enter results or paste the Winrate section from Mythic Tools. Use one total per commander and format from before PodyGuard.</p>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <label className="block">Imported commander
          <input value={name} onChange={event => setName(event.target.value)} maxLength={150}
            placeholder="Name or one exported card line"
            className="mt-1 h-11 w-full rounded-lg border border-muted/30 bg-void px-3 text-base" />
        </label>
        <label className="block">Format
          <select value={format} onChange={event => setFormat(event.target.value as MythicTotals['format'])}
            className="mt-1 h-11 w-full rounded-lg border border-muted/30 bg-void px-3 text-base">
            <option value="commander">Commander</option>
            <option value="duel-commander">Duel Commander</option>
          </select>
        </label>
        <div className="flex gap-2">
          <Button size="sm" variant={manual ? 'neon' : 'ghost'} aria-pressed={manual} onClick={() => setManual(true)}>Enter results</Button>
          <Button size="sm" variant={manual ? 'ghost' : 'neon'} aria-pressed={!manual} onClick={() => setManual(false)}>Paste stats</Button>
        </div>
        {manual ? (
          <div className="grid grid-cols-3 gap-2">
            {(['wins', 'losses', 'draws'] as const).map(field => (
              <label key={field} className="capitalize">{field}
                <input type="number" min="0" inputMode="numeric" value={counts[field]}
                  className="mt-1 h-11 w-full rounded-lg border border-muted/30 bg-void px-2 text-base"
                  onChange={event => setCounts({ ...counts, [field]: event.target.value })} />
              </label>
            ))}
          </div>
        ) : (
          <label className="block">Deck stats
            <textarea value={text} onChange={event => setText(event.target.value)} rows={4}
              placeholder="Winrate 0% 1 game 0 - 1 - 0"
              className="mt-1 w-full rounded-lg border border-muted/30 bg-void p-3 text-base" />
          </label>
        )}
        <div aria-live="polite">
          {totals ? <p className="text-neon">{commander} · {recordText(totals)}</p> : !manual && text && parsed.error}
          {previous && <p>Replaces {recordText(previous)} for this commander and format.</p>}
        </div>
        {stats?.hasMythicGames && <p>Imported Mythic games take priority. Commander summaries are excluded to avoid overlap. Duel Commander summaries remain available.</p>}
        <Button size="sm" variant="neon" disabled={!stats || !preview || excluded || busy}
          onClick={() => preview && void update(preview, false)}>
          {previous ? 'Replace totals' : 'Save totals'}
        </Button>
      </fieldset>
      <p role="status">{message}</p>
      {saved.map(row => (
        <div key={mythicKey(row)} className="flex items-center justify-between gap-2 border-t border-muted/20 pt-2">
          <div className="min-w-0 break-words">
            {row.commander} · {row.format === 'commander' ? 'Commander' : 'Duel Commander'}
            <p className="text-xs text-muted">{recordText(row)}</p>
          </div>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
            setName(row.commander);
            setFormat(row.format);
            setCounts({ wins: String(row.wins), losses: String(row.losses), draws: String(row.draws) });
            setManual(true);
            setMessage('');
          }}>Edit</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void update(row, true)}>Remove</Button>
        </div>
      ))}
    </div>
  );
}
