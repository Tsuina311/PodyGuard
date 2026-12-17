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
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const parsed = parseMythicStats(text);
  const commander = (commanderFromDeckLine(name) ?? name).trim();
  const saved = stats?.mythicTotals ?? [];
  const preview = parsed.totals && commander ? { ...parsed.totals, commander, format } : undefined;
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
      }
    } catch {
      setMessage('Could not update totals. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p>Copy one deck’s Winrate and results from Mythic Tools. Include only games played before you started tracking in PodyGuard.</p>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <label className="block">Commander for pasted stats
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
        <label className="block">Deck stats
          <textarea value={text} onChange={event => setText(event.target.value)} rows={4}
            placeholder="Winrate 0% 1 game 0 - 1 - 0"
            className="mt-1 w-full rounded-lg border border-muted/30 bg-void p-3 text-base" />
        </label>
        <div aria-live="polite">
          {text && (parsed.totals ? (
            <p className="text-neon">{commander} · {recordText(parsed.totals)}</p>
          ) : parsed.error)}
          {previous && <p>Replaces {recordText(previous)} for this commander and format.</p>}
        </div>
        {stats?.hasMythicGames && <p>Imported Mythic games take priority. Pasted Commander totals are excluded to avoid overlap. Duel Commander totals still count.</p>}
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
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void update(row, true)}>Remove</Button>
        </div>
      ))}
    </div>
  );
}
