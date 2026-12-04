import { expect, test } from './fixtures';
import { openHome, openQuickPlaySetup } from './helpers';

for (const tab of ['Quick game', 'Host event']) {
  test(`${tab} scrolls the selected setup below the sticky bar`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 540 });
    await openHome(page);
    const card = page.locator('.home-setup-card');
    const expectCardPosition = () => expect.poll(() => card.evaluate(element => {
      const top = element.getBoundingClientRect().top;
      const margin = parseFloat(getComputedStyle(element).scrollMarginTop);
      const maxScroll = document.documentElement.scrollHeight - innerHeight;
      const target = Math.min(maxScroll, scrollY + top - margin);
      return scrollY > 0 && top >= margin - 2 && Math.abs(scrollY - target) < 2;
    })).toBe(true);

    const bar = page.locator('.app-topbar');
    await expect(bar).toHaveCSS('position', 'sticky');
    expect(await bar.evaluate(element => getComputedStyle(element, '::before').backdropFilter)).toMatch(/blur\(/);
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await page.getByRole('tab', { name: 'Constructed', exact: true }).click();
    await expect(card.getByRole('heading', { name: /Constructed|Host event/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Classic', exact: true }).click();
    await expectCardPosition();
    await page.getByRole('button', { name: 'Commander', exact: true }).click();
    await expectCardPosition();

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('tab', { name: 'Limited', exact: true }).click();
    await expect(card.getByRole('heading', { name: 'Limited', exact: true })).toHaveCount(0);
    await expect(card.getByText(/Run a draft or sealed pod|Pick one Limited format/)).toHaveCount(0);
    await page.getByRole('radio', { name: 'Traditional Draft', exact: true }).locator('..').click();
    await expectCardPosition();
  });
}

test('a saved Limited pod can be resumed from the navigation menu', async ({ page }) => {
  await openHome(page);
  const menuButton = page.getByRole('button', { name: 'Navigation menu' });
  const resume = page.getByRole('link', { name: 'Resume limited pod', exact: true });
  await menuButton.click();
  await expect(resume).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.getByRole('tab', { name: 'Quick game', exact: true }).click();
  await page.getByRole('tab', { name: 'Limited', exact: true }).click();
  await page.getByRole('radio', { name: 'Traditional Draft', exact: true }).locator('..').click();
  await page.getByRole('button', { name: 'Start limited pod', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Seat and start draft', exact: true })).toBeVisible();
  await openHome(page);

  await page.getByRole('tab', { name: 'Quick game', exact: true }).click();
  await page.getByRole('tab', { name: 'Limited', exact: true }).click();
  await expect(page.getByText('Resume limited pod', { exact: true })).toHaveCount(0);
  await menuButton.click();
  await resume.click();
  await expect(page.getByRole('button', { name: 'Seat and start draft', exact: true })).toBeVisible();
});

for (const width of [320, 390, 768, 1280]) {
  test(`home controls stay reachable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await openHome(page);
    await expect(page.getByRole('tab', { name: 'Quick game' })).toBeInViewport();
    await expect(page.getByRole('tab', { name: 'Host event' })).toBeInViewport();
    const account = page.getByRole('link', { name: 'My playgroups', exact: true });
    await expect(account).not.toBeVisible();
    await page.getByRole('button', { name: 'Navigation menu' }).click();
    await expect(account).toBeVisible();
    await account.click({ trial: true });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Switch to .* mode/ }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: test.info().outputPath(`home-${width}.png`) });
  });
}

test('home summarizes the actual saved game and confirms cancellation', async ({
  page,
}) => {
  await openQuickPlaySetup(page, {
    baseModeLabel: 'Duel',
    commanderRules: false,
  });
  await page.getByPlaceholder('Player 1').fill('Ada');
  await page.getByPlaceholder('Player 2').fill('Bea');
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await page.waitForURL(/#\/match$/);
  // A hash change can precede React's commit and persistence effects. Leave
  // only after the tracker is rendered and its resumable game has been saved.
  await expect(
    page.getByRole('heading', { name: 'Ready to begin' }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const details = JSON.parse(
          localStorage.getItem('podyguard.active-match.details') ?? 'null',
        );
        return {
          path: localStorage.getItem('podyguard.active-match'),
          players: details?.players,
          hasProgress: Boolean(
            details?.storageKey && localStorage.getItem(details.storageKey),
          ),
        };
      }),
    )
    .toEqual({ path: '/match', players: ['Ada', 'Bea'], hasProgress: true });
  await page.goto('/');
  const card = page.getByRole('region', { name: 'ongoing game' });
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: 'Navigation menu' }).click();
  await expect(card).toContainText('Ada, Bea');
  await expect(card).toContainText('duel');
  await card.getByRole('button', { name: 'Resume game' }).click();
  await page.waitForURL(/#\/match$/);
  // A hash change can precede React's commit and persistence effects. Leave
  // only after the tracker is rendered and its resumable game has been saved.
  await expect(
    page.getByRole('heading', { name: 'Ready to begin' }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const details = JSON.parse(
          localStorage.getItem('podyguard.active-match.details') ?? 'null',
        );
        return {
          path: localStorage.getItem('podyguard.active-match'),
          players: details?.players,
          hasProgress: Boolean(
            details?.storageKey && localStorage.getItem(details.storageKey),
          ),
        };
      }),
    )
    .toEqual({ path: '/match', players: ['Ada', 'Bea'], hasProgress: true });
  await page.goto('/');
  await page.getByRole('button', { name: 'Navigation menu' }).click();
  await card.getByRole('button', { name: 'Cancel game', exact: true }).click();
  await card.getByRole('button', { name: 'Keep game' }).click();
  await expect(card.getByRole('button', { name: 'Resume game' })).toBeVisible();
  await card.getByRole('button', { name: 'Cancel game', exact: true }).click();
  await card.getByRole('button', { name: 'Discard game', exact: true }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Resume game' })).toHaveCount(
    0,
  );
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) =>
        key.startsWith('podyguard.tracker.sandbox.'),
      ),
    ),
  ).toEqual([]);
});

test('Playgroups remains reachable for a signed-in account with a long name', async ({
  page,
  request,
}) => {
  const demo = await (await request.get('/test/demo')).json();
  const name = 'AlexandraVeryLongAccountDisplayNameForOurPlaygroup';
  await page.addInitScript(
    (session) =>
      localStorage.setItem(
        'podyguard.account.session',
        JSON.stringify(session),
      ),
    { token: demo.token, account: { ...demo.account, displayName: name } },
  );
  await page.setViewportSize({ width: 320, height: 844 });
  await openHome(page);
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Navigation menu' }).click();
  const account = page.getByRole('link', { name: 'My playgroups', exact: true });
  await expect(account).toBeVisible();
  await account.click({ trial: true });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('saved event shortcuts show dates and can be removed from this device’s list', async ({ page }) => {
  // These fixtures represent active events; missing events are now pruned.
  await page.route(/\/api\/events\/(AB23CD|XY23AB)$/, route => route.fulfill({
    json: { status: 'open', expiresAt: new Date(Date.now() + 86_400_000).toISOString() },
  }));
  await page.setViewportSize({ width: 320, height: 844 });
  await openHome(page);
  await page.evaluate(() => {
    localStorage.setItem('podyguard.host.AB23CD', 'test-saved-host');
    localStorage.setItem('podyguard.player.XY23AB', 'test-saved-player');
    localStorage.setItem('podyguard.recent-events', JSON.stringify([
      { path: '/host/AB23CD', name: 'Friday Commander', seenAt: Date.UTC(2026, 10, 20, 12) },
    ]));
  });
  const openMenu = () => page.getByRole('button', { name: 'Navigation menu' }).click();
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Quick game' })).toBeInViewport();
  await expect(page.getByRole('tab', { name: 'Host event' })).toBeInViewport();
  const list = page.getByRole('navigation', { name: 'Recent events and invitations' });
  await expect(list).toHaveCount(0);
  await openMenu();
  const host = list.getByRole('listitem').filter({ hasText: 'Friday Commander' });
  const player = list.getByRole('listitem').filter({ hasText: 'XY23AB' });
  await expect(host.locator('time')).toHaveAttribute('datetime', '2026-11-20T12:00:00.000Z');
  await expect(host.locator('time')).toContainText(/Saved .*2026/);
  await expect(player).toContainText('Date unavailable');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await host.getByRole('button', { name: /Remove Friday Commander/ }).click();
  await expect(host).toHaveCount(0);
  await expect(player).toBeVisible();
  await page.reload();
  await openMenu();
  await expect(player).toBeVisible();
  await expect(host).toHaveCount(0);
  await player.getByRole('button', { name: /Remove XY23AB/ }).click();
  await expect(list).toHaveCount(0);
  await page.reload();
  await openMenu();
  await expect(list).toHaveCount(0);
  const credentials = await page.evaluate(() => [
    localStorage.getItem('podyguard.host.AB23CD'),
    localStorage.getItem('podyguard.player.XY23AB'),
  ]);
  expect(credentials).toEqual(['test-saved-host', 'test-saved-player']);
});
