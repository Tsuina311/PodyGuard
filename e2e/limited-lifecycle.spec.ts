import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import type { PlaygroupOverview, PublicLimitedSession } from '@podyguard/shared';
import { expect, test } from './fixtures';
import { createLimitedEvent, joinAsPlayer, prepareApp } from './helpers';

async function seedDraftPlaygroup(host: Page, count: number, label = 'Draft Night Playgroup') {
  // The demo account and its playgroups persist across tests and retries.
  const name = `${label} ${randomUUID()}`;
  const demo = await (await host.request.get('/test/demo')).json();
  const headers = { Authorization: `Bearer ${demo.token}` };
  const response = await host.request.post('/api/playgroups', {
    headers,
    data: { name },
  });
  expect(response.ok()).toBe(true);
  const { playgroup } = await response.json();
  for (let index = 1; index <= count; index++) {
    const guest = await host.request.post(`/api/playgroups/${playgroup.id}/guests`, {
      headers,
      data: { displayName: `Player ${index}` },
    });
    expect(guest.ok()).toBe(true);
  }
  await host.addInitScript(({ token, account, playgroupId }) => {
    localStorage.setItem('podyguard.account.session', JSON.stringify({ token, account }));
    localStorage.setItem('podyguard.account.preferredPlaygroupId', playgroupId);
  }, { token: demo.token, account: demo.account, playgroupId: playgroup.id });
  return { id: playgroup.id as string, name, headers };
}

test('a signed-in host can create Traditional Draft without the preferred playgroup', async ({ page }) => {
  await seedDraftPlaygroup(page, 1, 'Opt-out playgroup');
  const code = await createLimitedEvent(page, {
    name: 'Traditional Draft without a playgroup',
    formatLabel: 'Traditional Draft',
    playgroup: null,
  });
  const response = await page.request.get(`/api/events/${code}`);
  expect(response.ok()).toBe(true);
  expect(await response.json()).not.toHaveProperty('playgroupId');
});

async function recordTrackedWin(player: Page, seat: number) {
  await player.getByRole('button', { name: 'Use life tracker', exact: true }).click();
  await player.getByRole('button', { name: 'Reveal starting player', exact: true }).click();
  await player.getByRole('button', { name: 'Start', exact: true }).click();
  await player.getByTitle('Show seat controls', { exact: true }).click();
  await player.getByTitle('Match menu', { exact: true }).click();
  await player.getByRole('button', { name: 'Game won by', exact: true }).click();
  await player.getByRole('button', { name: new RegExp(`, Seat ${seat}$`) }).click();
  await player.getByRole('button', { name: 'Yes, they won', exact: true }).click();
  await player.getByRole('button', { name: 'Record game result', exact: true }).click();
}

function currentStep(player: Page) {
  return player.getByRole('list', { name: 'Event progress' }).locator('[aria-current="step"]');
}

for (const format of [
  { label: 'Traditional Draft', count: 8, bestOf: 3 },
  { label: 'Pick-Two Draft', count: 4, bestOf: 3 },
  { label: 'Sealed', count: 4, bestOf: 1 },
] as const) {
  test(`${format.label}: full physical-card event through final standings`, async ({ page: host, browser }) => {
    test.setTimeout(240_000);
    const players: Page[] = [];
    let phaseDisplay: Page | undefined;
    const playgroup = format.label === 'Traditional Draft'
      ? await seedDraftPlaygroup(host, format.count)
      : undefined;
    const code = await createLimitedEvent(host, {
      name: `E2E ${format.label} lifecycle`,
      formatLabel: format.label,
      playgroup: playgroup?.name,
      matchStructure: format.bestOf === 3 ? 'BO3' : 'BO1',
    });
    try {
      await test.step('Players join and ready through independent browsers', async () => {
        for (let index = 0; index < format.count; index++) {
          const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
          players.push(player);
          if (playgroup && index < 2) {
            await player.addInitScript(() => localStorage.setItem('podyguard-theme', 'light'));
          }
          const name = `Player ${index + 1}`;
          if (playgroup) {
            await prepareApp(player);
            await player.goto(`/#/e/${code}`);
            if (index === 0) {
              await expect(currentStep(player)).toHaveText('Join');
              await expect(player.getByRole('link', { name: 'Join as another person' })).toHaveCount(0);
            }
            await player.getByRole('button', { name: `${name} Select →`, exact: true }).click();
            await player.getByRole('button', { name: 'Join event', exact: true }).click();
          } else {
            await joinAsPlayer(player, code, name);
          }
          const joinLobby = player.getByRole('button', { name: 'Join the lobby', exact: true });
          if (await joinLobby.isVisible()) await joinLobby.click();
          const ready = player.getByRole('button', { name: "I'm ready", exact: true });
          await expect(ready).toBeInViewport({ ratio: 1 });
          await ready.click();
          await expect(player.getByRole('button', { name: 'Not ready yet', exact: true })).toBeVisible();
          if (index === 0) {
            await expect(currentStep(player)).toHaveText('Ready');
            if (format.label === 'Sealed') {
              await expect(player.getByRole('list', { name: 'Event progress' }).getByText('Draft', { exact: true })).toHaveCount(0);
            }
          }
        }
      });
      await host.getByRole('button', { name: 'Assign to tables', exact: true }).click();
      await expect(currentStep(players[0]!)).toHaveText('Seat');
      if (playgroup) {
        await expect(host.getByText('8 seating', { exact: true })).toBeVisible();
        await expect(host.getByText(/Nobody has joined yet/)).toHaveCount(0);
        const hostDrop = host.getByRole('button', { name: 'Drop Player 1', exact: true });
        host.once('dialog', async (dialog) => {
          expect(dialog.message()).toContain('Drop Player 1');
          await dialog.dismiss();
        });
        await hostDrop.click();
        await expect(hostDrop).toBeVisible();
        phaseDisplay = await browser.newPage({ viewport: { width: 1280, height: 800 } });
        await prepareApp(phaseDisplay);
        await phaseDisplay.goto(`/#/display/event/${code}`);
        await expect(phaseDisplay.getByText(/^0 \/ 8 seated · waiting for/)).toBeVisible();
        await expect(phaseDisplay.getByRole('heading', { name: 'Queues' })).toHaveCount(0);
        await expect(phaseDisplay.getByRole('heading', { name: 'Live games' })).toHaveCount(0);
      }
      await expect(host.getByRole('button', { name: format.label === 'Sealed' ? 'Start deckbuilding' : 'Start draft', exact: true })).toBeDisabled();
      await test.step('Everyone chooses a seat and confirms', async () => {
        for (const [index, player] of players.entries()) {
          const open = player.getByRole('button', { name: `Seat ${index + 1} Open`, exact: true });
          if (playgroup && index === 1) {
            await expect(player.getByRole('heading', { name: 'Pick your seat' })).toBeInViewport({ ratio: 1 });
            await expect(player.getByText('Pack 1 passes left', { exact: true })).toBeVisible();
            await expect(player.getByText(/^1 \/ 8 seated · waiting for/)).toBeVisible();
            await expect(player.locator('html')).toHaveAttribute('data-theme', 'light');
            const taken = player.getByRole('button', { name: 'Seat 1 Player 1', exact: true });
            await expect(taken).toBeDisabled();
            const openColor = await open.evaluate(button => getComputedStyle(button).backgroundColor);
            // The seat becomes disabled before its background transition finishes.
            await expect(taken).not.toHaveCSS('background-color', openColor);
            expect(await open.evaluate(button => getComputedStyle(button).borderTopStyle)).toBe('dashed');
            expect(await taken.evaluate(button => getComputedStyle(button).borderTopStyle)).toBe('solid');
          }
          await open.click();
          const seated = player.getByRole('button', { name: "I'm seated", exact: true });
          await expect(seated).toBeInViewport({ ratio: 1 });
          await seated.click();
        }
      });
      if (format.label !== 'Sealed') {
        await host.getByRole('button', { name: 'Start draft', exact: true }).click();
        await expect(currentStep(players[0]!)).toHaveText('Draft');
        await expect(players[0]!.getByText(format.label === 'Pick-Two Draft' ? /Take two cards each pick/ : /Take one card each pick/)).toBeVisible();
        if (playgroup) {
          await expect(phaseDisplay!.getByText('Draft', { exact: true })).toBeVisible();
          const player = players[0]!;
          await expect(player.getByRole('button', { name: 'We are done drafting', exact: true })).toBeInViewport({ ratio: 1 });
          player.once('dialog', async (dialog) => {
            expect(dialog.message()).toContain('You’ll be removed from the draft');
            await dialog.dismiss();
          });
          await player.getByRole('button', { name: 'Leave this draft', exact: true }).click();
          await expect(player.getByRole('button', { name: 'We are done drafting', exact: true })).toBeVisible();
          await host.getByRole('tab', { name: 'Settings', exact: true }).click();
          const settings = host.getByRole('tabpanel', { name: 'Settings', exact: true });
          await expect(settings.getByRole('checkbox', { name: 'Show returning-player suggestions on join' })).toBeChecked();
          await expect(settings.getByRole('link', { name: playgroup.name, exact: true })).toHaveCount(0);
          await host.getByRole('tab', { name: 'Tables', exact: true }).click();
        }
        await host.getByRole('button', { name: 'Pause timer', exact: true }).click();
        await expect(host.getByRole('button', { name: 'Resume timer', exact: true })).toBeVisible();
        await host.reload();
        await host.getByRole('button', { name: 'Resume timer', exact: true }).click();
        for (const [index, player] of players.entries()) {
          await player.getByRole('button', { name: index === 0 ? 'We are done drafting' : 'Confirm that you are done drafting', exact: true }).click();
          if (playgroup && index === 0) {
            for (const surface of [player, host, phaseDisplay!]) {
              await expect(surface.getByText(/^1 \/ 8 done · waiting for/)).toBeVisible();
            }
          }
        }
      } else {
        await host.getByRole('button', { name: 'Start deckbuilding', exact: true }).click();
        await expect(host.getByRole('button', { name: 'Start draft', exact: true })).toHaveCount(0);
      }
      await host.getByRole('button', { name: 'Pause timer', exact: true }).click();
      await expect(host.getByRole('button', { name: 'Resume timer', exact: true })).toBeVisible();
      await host.getByRole('button', { name: 'Resume timer', exact: true }).click();
      await test.step('Deck readiness advances to round one', async () => {
        if (phaseDisplay) await expect(phaseDisplay.getByText('Deckbuilding', { exact: true })).toBeVisible();
        await expect(currentStep(players[0]!)).toHaveText('Deck');
        for (const [index, player] of players.entries()) {
          if (index === 0) await player.reload();
          const deckReady = player.getByRole('button', { name: 'Deck is ready', exact: true });
          await expect(deckReady).toBeInViewport({ ratio: 1 });
          await deckReady.click();
          if (playgroup && index === 0) {
            for (const surface of [player, host, phaseDisplay!]) {
              await expect(surface.getByText(/^1 \/ 8 decks ready · waiting for/)).toBeVisible();
            }
          }
        }
        await expect(currentStep(players[0]!)).toHaveText('Play');
        if (phaseDisplay) {
          await expect(phaseDisplay.getByText('Rank', { exact: true })).toHaveCount(0);
          await phaseDisplay.getByRole('button', { name: 'Projector size', exact: true }).click();
          await expect(phaseDisplay.getByRole('button', { name: 'Projector size', exact: true })).toHaveAttribute('aria-pressed', 'true');
        }
      });

      // Match identities come from the real response. Every result is submitted through a player's UI.
      // Capture each round result response to verify completion and table release without test-only mutations.
      let session: PublicLimitedSession | undefined;
      let corrected = false;
      for (let round = 1; round <= 3; round++) {
        await test.step(`Play and report round ${round}`, async () => {
          await players[0]!.getByRole('button', { name: 'Start without life tracker', exact: true }).click();
          if (playgroup && round === 1) {
            await expect(phaseDisplay!.getByText('Round 1', { exact: true }).first()).toBeVisible();
            const player = players[0]!;
            const resultButton = player.getByRole('button', { name: /^Player \d+ wins game 1$/ }).first();
            await expect(resultButton).toBeInViewport({ ratio: 1 });
            await expect(player.getByRole('button', { name: 'Report match draw', exact: true })).toBeHidden();
            player.once('dialog', async (dialog) => {
              expect(dialog.message()).toMatch(/Confirm result: Player \d+ wins game 1/);
              await dialog.dismiss();
            });
            await resultButton.click();
            await expect(player.getByText('Best of 3 · 0–0', { exact: true })).toBeVisible();
            await player.getByText('Playing as Player 1 · switch player', { exact: true }).click();
            await player.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
            await expect(player.getByRole('button', { name: 'Menu', exact: true })).not.toBeInViewport();
            await player.getByText('Playing as Player 1 · switch player', { exact: true }).click();
          }
          for (const player of players) {
            const wins = player.getByRole('button', { name: /^Player \d+ wins(?: game \d+)?$/ });
            // A match already reported by its opponent has no result buttons.
            // Wait for either the result controls or a visible result/waiting state.
            await expect.poll(async () => (await wins.count()) > 0 || (await player.getByText(/Result:|Next matches are on the way|This pod is finished/).count()) > 0).toBe(true);
            if (await wins.count()) {
              let opponentWins = 0;
              if (format.bestOf === 3) {
                if (playgroup && round === 1 && player === players[0]) {
                  const opponentWin = await wins.nth(1).textContent();
                  await recordTrackedWin(player, opponentWin?.startsWith('Player 1 wins') ? 1 : 2);
                  await expect(player.getByText('Best of 3 · 0–1', { exact: true })).toBeVisible();
                  for (const [slot, score] of [['A', '1–0'], ['B', '0–1']] as const) {
                    await host.getByRole('button', { name: 'Edit game scores', exact: true }).click();
                    await host.getByRole('combobox', { name: 'Game 1 winner', exact: true }).selectOption(slot);
                    await host.getByRole('button', { name: 'Save game scores', exact: true }).click();
                    await expect(player.getByText(`Best of 3 · ${score}`, { exact: true })).toBeVisible();
                  }
                  await host.getByRole('tab', { name: 'Overview', exact: true }).click();
                  const swiss = host.getByRole('region', { name: 'Swiss stage', exact: true });
                  await expect(swiss.getByRole('heading', { name: /^Round 1/ })).toHaveAttribute('aria-current', 'step');
                  await expect(swiss.getByText('Pairings pending', { exact: true })).toHaveCount(2);
                  const progress = host.getByTestId('limited-match-progress').filter({ hasText: 'Best of 3 · 0–1' });
                  await expect(progress).toHaveCount(1);
                  await expect(progress).toContainText('Game 2 · waiting to start');
                  const display = await browser.newPage();
                  await prepareApp(display);
                  await display.goto(`/#/display/event/${code}`);
                  const displayProgress = display.getByTestId('limited-match-progress');
                  await expect(displayProgress.filter({ hasText: 'Best of 3 · 0–1' })).toHaveCount(1);
                  await player.reload();
                  await expect(player.getByRole('button', { name: 'Track game 2', exact: true })).toBeVisible();
                  player.once('dialog', dialog => dialog.accept());
                  await wins.first().click();
                  await expect(player.getByText('Best of 3 · 1–1', { exact: true })).toBeVisible();
                  await expect(host.getByTestId('limited-match-progress').filter({ hasText: 'Best of 3 · 1–1' })).toHaveCount(1);
                  await player.getByRole('button', { name: 'Start without life tracker', exact: true }).click();
                  await expect(host.getByTestId('limited-match-progress').filter({ hasText: 'Best of 3 · 1–1' })).toContainText(/Game 3 · \d+:\d+ elapsed/);
                  await expect(displayProgress.filter({ hasText: 'Best of 3 · 1–1' })).toContainText(/Game 3 · \d+:\d+ elapsed/);
                  await host.screenshot({ path: test.info().outputPath('host-limited-progress.png'), fullPage: true });
                  await display.screenshot({ path: test.info().outputPath('public-limited-progress.png'), fullPage: true });
                  await display.close();
                  await host.getByRole('tab', { name: 'Desk', exact: true }).click();
                  await expect(wins.first()).toHaveText(/wins game 3$/);
                  opponentWins = 1;
                } else {
                  player.once('dialog', dialog => dialog.accept());
                  await wins.first().click();
                  await expect(player.getByText('Best of 3 · 1–0', { exact: true })).toBeVisible();
                  await expect(wins.first()).toHaveText(/wins game 2$/);
                }
              }
              const response = player.waitForResponse(response => response.url().includes('/matches/') && response.url().endsWith('/result') && response.request().method() === 'POST');
              player.once('dialog', dialog => dialog.accept());
              await wins.first().click();
              const result = await response;
              expect(result.ok()).toBe(true);
              session = (await result.json()).session;
              const matchId = result.url().split('/').at(-2);
              expect(session!.rounds.find(item => item.number === round)!.matches.find(match => match.id === matchId)).toMatchObject({
                outcome: 'PLAYER_A_WIN',
                playerAGameWins: format.bestOf === 3 ? 2 : 1,
                playerBGameWins: opponentWins,
              });
              if (playgroup && round === 1) {
                const draftSeats = new Map(session!.participants.map((person) => [person.participantId, person.draftSeat]));
                expect(session!.rounds[0]!.matches.map((match) => [
                  draftSeats.get(match.playerAId),
                  draftSeats.get(match.playerBId!),
                ])).toEqual([[1, 5], [2, 6], [3, 7], [4, 8]]);
              }
              if (opponentWins) await expect(player.getByText('Waiting for the other matches in this round.')).toBeVisible();
              if (!corrected && round === 1) {
                host.once('dialog', dialog => dialog.accept('E2E: winner entered backwards'));
                const correction = host.waitForResponse(response => response.url().endsWith('/correct') && response.request().method() === 'POST');
                const correctedMatch = session!.rounds.find(item => item.number === round)!.matches.find(match => match.id === matchId)!;
                const winner = session!.participants.find(person => person.participantId === correctedMatch.playerBId)!.displayName;
                await host.getByRole('button', { name: `${winner} wins`, exact: true }).first().click();
                const correctionResponse = await correction;
                expect(correctionResponse.ok()).toBe(true);
                const correctedSession = (await correctionResponse.json()).session;
                expect(correctedSession.rounds[0].matches.find((match: { id: string }) => match.id === matchId).outcome).toBe('PLAYER_B_WIN');
                corrected = true;
              }
              // The last result automatically pairs the next round. Its result
              // buttons may already be visible, so absence is not a valid assertion.
              if ((session!.currentRound ?? 0) > round || session!.status === 'COMPLETED') break;
              await expect(wins).toHaveCount(0);
            }
          }
        });
        expect(session).toBeDefined();
        if (session!.status === 'COMPLETED') break;
        if (session!.status === 'BETWEEN_ROUNDS') {
          await host.getByRole('button', { name: `Start round ${round + 1}`, exact: true }).click();
        } else {
          expect(session!.currentRound).toBe(round + 1);
        }
      }
      expect(session!.status).toBe('COMPLETED');
      const finishedTimeline = players[0]!.getByRole('list', { name: 'Event progress' });
      await expect(finishedTimeline.getByText('complete', { exact: true })).toHaveCount(format.label === 'Sealed' ? 5 : 6);
      await expect(currentStep(players[0]!)).toHaveCount(0);
      expect(corrected).toBe(true);
      expect(session!.standings).toHaveLength(format.count);
      await expect(host.getByRole('columnheader', { name: 'Points', exact: true })).toBeVisible();
      const tables = await host.request.get(`/api/events/${code}/tables`);
      expect(tables.ok()).toBe(true);
      expect((await tables.json()).tables.every((table: { status: string }) => table.status === 'free')).toBe(true);
      await host.reload();
      await expect(host.getByText('COMPLETED', { exact: true })).toHaveCount(format.count + 1);
      await host.getByRole('tab', { name: 'Overview' }).click();
      const overview = host.getByRole('tabpanel', { name: 'Overview' });
      await expect(overview.getByRole('heading', { name: 'Queues' })).toBeVisible();
      await expect(overview.getByRole('columnheader', { name: 'Points', exact: true })).toBeVisible();
      if (playgroup) {
        const response = await host.request.get(`/api/playgroups/${playgroup.id}`, { headers: playgroup.headers });
        expect(response.ok()).toBe(true);
        const { overview: history } = await response.json() as { overview: PlaygroupOverview };
        expect(history.guests).toHaveLength(8);
        const decks = history.guests.map(({ guest, savedDecks, stats }) => {
          const standing = session!.standings.find(row => row.displayName === guest.displayName);
          expect(standing).toBeDefined();
          expect(savedDecks).toHaveLength(0);
          expect(stats.mostUsedCommanders).toHaveLength(0);
          expect(stats.limitedDecks).toHaveLength(1);
          expect(stats.limitedDecks?.[0]).toMatchObject({
            mode: 'BOOSTER_DRAFT',
            eventName: 'E2E Traditional Draft lifecycle',
            matches: 3,
            wins: standing!.matchWins,
            losses: standing!.matchLosses,
            draws: 0,
          });
          return stats.limitedDecks![0]!;
        });
        expect(new Set(decks.map(deck => deck.id)).size).toBe(8);
        expect(decks.reduce((total, deck) => total + deck.wins, 0)).toBe(12);
        expect(decks.reduce((total, deck) => total + deck.losses, 0)).toBe(12);
        await host.goto(`/#/playgroups/${playgroup.id}`);
        await host.getByRole('button', { name: 'Decks, stats & edit', exact: true }).first().click();
        const deckStats = host.getByRole('region', { name: 'Limited deck stats' });
        await expect(deckStats.getByText('Traditional Draft 1', { exact: true })).toBeVisible();
        await expect(deckStats.getByText(/3 matches · \dW · \dL · 0D/)).toBeVisible();
      }
    } finally {
      await phaseDisplay?.close();
      await Promise.all(players.map(player => player.close()));
    }
  });
}
