import { useEffect, useRef, useState } from 'react';
import { mythicKey, type DerivedStats, type MythicTotals } from '@podyguard/shared';
import { saveMythicTotals } from './api';
import { scanVideo, type RecordingRow } from './mythic-recording';
import { createReader } from './mythic-reader';
import { Button } from './ui/Button';

const fieldClass = 'mt-1 min-h-11 w-full rounded-lg border border-muted/30 bg-void px-2 text-base';

export function MythicRecordingImport({ token, stats, refresh }: {
  token: string;
  stats: DerivedStats | null;
  refresh: () => Promise<void>;
}) {
  const [rows, setRows] = useState<RecordingRow[]>([]);
  const [frames, setFrames] = useState<Pick<RecordingRow, 'second' | 'thumbnail'>[]>([]);
  const [status, setStatus] = useState('');
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  async function scan(file: File) {
    const controller = new AbortController();
    current.current = controller;
    setScanning(true);
    setRows([]);
    setFrames([]);
    setStatus('Opening recording…');
    const seen = new Set<string>();
    try {
      const reader = createReader();
      await scanVideo(file, controller.signal, reader, (second, duration, row) => {
          setStatus(`Reading ${second + 1} of ${Math.ceil(duration)} seconds…`);
          if (!row) return;
          const signature = JSON.stringify([mythicKey(row), row.wins, row.losses, row.draws]);
          if (row.commander && seen.has(signature)) return;
          seen.add(signature);
          setRows(previous => [...previous, row]);
        }, (second, thumbnail) => {
          setFrames(previous => [...previous, { second, thumbnail }]);
        });
      setStatus(seen.size ? 'Review each result against its frame before saving.' :
        'Automatic recognition was unavailable or found no deck totals. Select a frame below to enter results.');
    } catch (error) {
      setStatus(controller.signal.aborted ? 'Scan stopped.' :
        error instanceof Error ? error.message : 'Could not read the recording.');
    } finally {
      current.current = null;
      setScanning(false);
    }
  }

  function edit(index: number, patch: Partial<MythicTotals>) {
    setRows(currentRows => currentRows.map((row, i) => i === index ? { ...row, ...patch } : row));
  }

  const keys = rows.map(mythicKey);
  const duplicate = new Set(keys).size !== rows.length;
  const excluded = stats?.hasMythicGames && rows.some(row => row.format === 'commander');
  const invalid = rows.some(row => !row.commander.trim() || row.commander.length > 150 ||
    [row.wins, row.losses, row.draws].some(n => !Number.isInteger(n) || n < 0) ||
    row.wins + row.losses + row.draws < 1 || row.wins + row.losses + row.draws > 1000000);

  async function save() {
    setSaving(true);
    let count = 0;
    try {
      for (const { commander, format, wins, losses, draws } of rows) {
        await saveMythicTotals(token, { commander: commander.trim(), format, wins, losses, draws }, false);
        count++;
        setRows(remaining => remaining.slice(1));
      }
      setFrames([]);
      setStatus(`Saved ${count} deck summaries.`);
    } catch {
      setStatus(`Saved ${count}. Review and retry the remaining summaries.`);
    } finally {
      await refresh();
      setSaving(false);
    }
  }

  return (
    <section className="space-y-3">
      <h3 className="font-semibold">Import a saved screen recording</h3>
      <p>Use your phone’s screen recorder in the Mythic Tools app. Pause on each deck’s Stats screen for 2–3 seconds with the name and results visible. Stop recording, then choose the saved video here. Clips can be up to five minutes long.</p>
      <p className="text-xs text-muted">The video stays on this device. Only confirmed totals are saved. Include games played before you started tracking in PodyGuard.</p>
      {!('TextDetector' in window) && (
        <p>This browser can extract frames for manual review. Automatic text recognition is unavailable.</p>
      )}
      <input type="file" accept="video/*" className="w-full" aria-label="Choose screen recording"
        disabled={scanning || saving || rows.length > 0}
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void scan(file);
        }} />
      <p role="status">{status}</p>
      {scanning && <Button variant="ghost" size="sm" onClick={() => current.current?.abort()}>Stop scan</Button>}
      {!scanning && frames.length > 0 && (
        <details open={!rows.length}>
          <summary className="cursor-pointer py-2 text-neon">Choose a missed screen ({frames.length})</summary>
          <div className="grid max-h-80 grid-cols-3 gap-2 overflow-auto">
            {frames.map(frame => (
              <button type="button" className="rounded-lg border border-muted/30 p-1" key={frame.second}
                disabled={saving} onClick={() => {
                  setRows(previous => [...previous, { ...frame, commander: '', format: 'commander',
                    wins: NaN, losses: NaN, draws: 0 }]);
                  setFrames(previous => previous.filter(item => item !== frame));
                  setStatus('Enter this deck’s name, format and results.');
                }}>
                <img src={frame.thumbnail} alt="" loading="lazy" className="w-full" />
                Add {frame.second}s
              </button>
            ))}
          </div>
        </details>
      )}
      {!scanning && rows.map((row, index) => (
        <fieldset key={row.second} disabled={saving} className="min-w-0 space-y-2 rounded-xl border border-muted/25 p-3">
          <legend>Frame at {row.second}s</legend>
          <details open={!row.commander && Number.isNaN(row.wins)}>
            <summary className="cursor-pointer text-neon">Check original frame</summary>
            <img className="mx-auto max-w-full" src={row.thumbnail} alt="Recorded deck stats" />
          </details>
          <label className="block">Commander at {row.second}s
            <input className={fieldClass} value={row.commander} maxLength={150}
              onChange={event => edit(index, { commander: event.target.value })} />
          </label>
          <label className="block">Format
            <select className={fieldClass} value={row.format}
              onChange={event => edit(index, { format: event.target.value as MythicTotals['format'] })}>
              <option value="commander">Commander</option>
              <option value="duel-commander">Duel Commander</option>
            </select>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['wins', 'losses', 'draws'] as const).map(field => (
              <label key={field} className="capitalize">{field}
                <input className={fieldClass} type="number" inputMode="numeric" min={0}
                  value={Number.isNaN(row[field]) ? '' : row[field]}
                  onChange={event => edit(index, { [field]: event.target.valueAsNumber })} />
              </label>
            ))}
          </div>
          {stats?.mythicTotals?.some(saved => mythicKey(saved) === keys[index]) &&
            <p>Replaces existing totals for this commander and format.</p>}
          <Button size="sm" variant="ghost" onClick={() => setRows(rows.filter(item => item !== row))}>Skip deck</Button>
        </fieldset>
      ))}
      {!scanning && (rows.length > 0 || frames.length > 0) && (
        <>
          {duplicate && <p>Keep one summary per commander and format. Skip or correct duplicates.</p>}
          {excluded && <p>Individual Mythic games already count toward Commander stats. Skip overlapping Commander summaries.</p>}
          {invalid && <p>Check commander names and enter whole results for at least one game.</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="neon" disabled={saving || !rows.length || !stats || invalid || duplicate || excluded}
              onClick={() => void save()}>Save reviewed totals ({rows.length})</Button>
            <Button size="sm" variant="ghost" disabled={saving} onClick={() => { setRows([]); setFrames([]); setStatus(''); }}>Discard</Button>
          </div>
        </>
      )}
    </section>
  );
}
