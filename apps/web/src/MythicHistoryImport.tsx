import { PreviousResultsForm } from './PreviousResultsForm';
import { MythicStatsPaste } from './MythicStatsPaste';
import { useState } from 'react';
import { readMythicHistory, type MythicGame, type DerivedStats } from '@podyguard/shared';
import { removeMythicGames, submitMythicGames } from './api';
import { Button } from './ui/Button';

type Preview = ReturnType<typeof readMythicHistory>;

export function MythicHistoryImport({ token, refresh, stats }: { token: string; stats: DerivedStats | null; refresh: () => Promise<void> }) {
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const [confirmRemoval, setConfirmRemoval] = useState(false);

  async function removeFiles() {
    setBusy(true);
    try {
      await removeMythicGames(token);
      setPreview(undefined);
      setConfirmRemoval(false);
      await refresh();
      setMessage('Removed all games imported from Mythic Tools files.');
    } catch {
      setMessage('Could not remove imported games. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(games: MythicGame[], confirm: boolean) {
    const accepted = new Set<string>();
    for (let i = 0; i < games.length; i += 25) {
      const result = await submitMythicGames(token, games.slice(i, i + 25), confirm);
      for (const id of result.accepted) accepted.add(id);
    }
    return games.filter(game => accepted.has(game.id));
  }

  async function review(file: File) {
    setBusy(true);
    setPreview(undefined);
    setMessage('');
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error('Choose a file under 25 MB.');
      const parsed = readMythicHistory(JSON.parse(await file.text()));
      const games = await submit(parsed.games, false);
      setPreview({ ...parsed, games, duplicates: parsed.duplicates + parsed.games.length - games.length });
    } catch (error) {
      setMessage(error instanceof SyntaxError ? 'This file is not valid JSON.' :
        error instanceof Error ? error.message : 'Could not preview history.');
    } finally {
      setBusy(false);
    }
  }

  async function save(games: MythicGame[]) {
    setBusy(true);
    setMessage('');
    try {
      const saved = await submit(games, true);
      setMessage(`Imported ${saved.length} games into your personal history.`);
      setPreview(undefined);
    } catch {
      setMessage('Import interrupted. Retry to finish. Games already saved will be skipped.');
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  return (
    <details className="rounded-xl border border-muted/20 bg-void/50 p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-neon">Import history</summary>
      <div className="mt-3 space-y-3">
        <details open>
          <summary className="cursor-pointer py-2 font-semibold">Lifetime statistics</summary>
          {stats && <PreviousResultsForm token={token} saved={stats.previousResults} refresh={refresh} />}
        </details>
        {stats?.previousResults && <p className="text-muted text-xs">Your previous totals already cover imported games. Add decks and files for more detail.</p>}
        <details>
          <summary className="cursor-pointer py-2 font-semibold">Per-deck statistics</summary>
          <MythicStatsPaste token={token} refresh={refresh} stats={stats} />
        </details>
        <details>
          <summary className="cursor-pointer py-2 font-semibold">Import from file</summary>
          {stats?.mythicTotals?.some(row => row.format === 'commander') && (
            <p>Importing games will exclude all Commander deck summaries from your stats.</p>
          )}
          {stats?.hasMythicGames && (
            <Button size="sm" variant="ghost" disabled={busy}
              onClick={() => confirmRemoval ? void removeFiles() : setConfirmRemoval(true)}>
              {confirmRemoval ? 'Confirm removal of all file imports' : 'Remove imported Mythic games'}
            </Button>
          )}
          <p>Choose a Mythic Tools game history JSON file with your profile and completed Commander games.
            Collection CSVs only contain cards.</p>
          <a className="block text-neon underline" href={import.meta.env.BASE_URL + "mythic-example.json"} download>Download example JSON</a>
          <p className="text-xs text-muted">PodyGuard checks game details against your account for duplicates.
            Only confirmed games count toward your stats. Opponents stay unlinked.</p>
          <input aria-label="Mythic Tools history file" className="w-full" type="file" accept=".json,application/json"
            disabled={busy} onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void review(file);
            }} />
          <p role="status">{busy ? 'Processing history…' : message}</p>
          {preview && (
            <>
              <p>{preview.ownerName} · {preview.games.length} new games · {preview.duplicates} duplicates · {preview.skipped} unsupported or incomplete</p>
              <ul className="max-h-64 divide-y divide-muted/20 overflow-auto">
                {preview.games.map(game => {
                  const me = game.seats.find(seat => seat.mine)!;
                  const result = me.won ? 'Win' : game.seats.some(seat => seat.won) ? 'Loss' : 'No winner';
                  return (
                    <li key={game.id} className="py-2">
                      {new Date(game.startedAt).toLocaleDateString()} · {me.commander || me.deck || me.name} · {result}
                      <p className="text-xs text-muted">{game.seats.map(seat => seat.name).join(' · ')}</p>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={busy || !preview.games.length} onClick={() => void save(preview.games)}>
                  Import {preview.games.length} games
                </Button>
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => setPreview(undefined)}>Cancel</Button>
              </div>
            </>
          )}
        </details>
      </div>
    </details>
  );
}
