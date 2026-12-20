import { expect, test } from './fixtures';
import { prepareApp } from './helpers';

test('demo account remembers friends, commanders, results and opponents after a fresh browser session', async ({ browser, request }) => {
  const response = await request.get('/test/demo');
  expect(response.ok()).toBe(true);
  const demo = await response.json();
  for (let visit = 0; visit < 2; visit++) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    try {
      const page = await context.newPage();
      await prepareApp(page);
      await page.addInitScript(session => localStorage.setItem('podyguard.account.session', JSON.stringify(session)), { token: demo.token, account: demo.account });
      await page.goto('/#/account');
      await expect(page.getByText('Demo Friday Friends', { exact: true }).first()).toBeVisible();
      const overview = await request.get(`/api/playgroups/${demo.playgroup.id}`, { headers: { Authorization: `Bearer ${demo.token}` } });
      expect(overview.ok()).toBe(true);
      const { guests, recordedGamesCount } = (await overview.json()).overview;
      expect(recordedGamesCount).toBe(1);
      expect(guests).toHaveLength(4);
      for (const guest of guests) {
        expect(guest.savedDecks).toHaveLength(1);
        expect(guest.stats.gamesPlayed).toBe(1);
        expect(guest.stats.mostPlayedWith).toHaveLength(3);
        expect(guest.stats.wins).toBe(guest.guest.displayName === 'Ada' ? 1 : 0);
        expect(guest.stats.losses).toBe(guest.guest.displayName === 'Ada' ? 0 : 1);
      }
    } finally { await context.close(); }
  }
});

test('admin can inspect demo results and lock the console', async ({ page }, info) => {
  await prepareApp(page);
  await page.goto('/#/admin');
  await page.getByLabel('Admin access token').fill('wrong-token');
  await page.getByRole('button', { name: 'Open administration' }).click();
  await expect(page.getByRole('alert')).toContainText('denied');
  await page.getByLabel('Admin access token').fill('local-demo-admin-token-not-for-production');
  await page.getByRole('button', { name: 'Open administration' }).click();
  await page.getByRole('button', { name: 'Demo Friday Friends', exact: true }).click();
  const details = page.getByRole('region', { name: 'Playgroup details' });
  await expect(details).toContainText('4 players · 1 recorded games');
  await expect(details).toContainText('Muldrotha, the Gravetide');
  await expect(details).toContainText('1 wins · 0 losses');
  await expect(details).toContainText('0 wins · 1 losses');
  await expect(details).toContainText('Bea (1)');
  await info.attach('admin-demo', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await page.getByRole('button', { name: 'Lock administration' }).click();
  await expect(details).toHaveCount(0);
  await expect(page.getByLabel('Admin access token')).toHaveValue('');
});

test('phone menu opens profile editing and personal history separately from playgroups', async ({ page, request }) => {
  const demo = await (await request.get('/test/demo')).json();
  await prepareApp(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(session => {
    localStorage.setItem('podyguard.account.session', JSON.stringify(session));
  }, { token: demo.token, account: demo.account });
  // Keep the shared demo identity unchanged for other browser workers.
  let account = { ...demo.account, authUserId: 'google:phone-profile' };
  await page.route('**/api/account/me', async route => {
    if (route.request().method() === 'PATCH') {
      account = { ...account, ...route.request().postDataJSON() };
      return route.fulfill({ json: { account } });
    }
    const response = await route.fetch();
    return route.fulfill({ response, json: { ...await response.json(), account } });
  });
  await page.goto('/#/');
  const open = async (name: string) => {
    await page.getByRole('button', { name: 'Navigation menu', exact: true }).click();
    await page.getByRole('navigation', { name: 'Navigation menu' })
      .getByRole('link', { name, exact: true }).click();
  };
  await open('Profile');
  const connection = page.getByRole('region', { name: 'Signed in with Google' });
  await expect(connection).toContainText(demo.account.email);
  await expect(connection.getByRole('button', { name: 'Sign out' })).toBeVisible();
  const displayName = page.getByRole('textbox', { name: 'Display name' });
  await expect(displayName).toHaveValue(demo.account.displayName);
  await expect(page.getByRole('group', { name: 'Player avatar' })).toBeVisible();
  // Every painted option comes from the same bundle, with no individual image requests.
  const picker = page.getByRole('group', { name: 'Player avatar' });
  const painted = picker.locator('label').filter({ has: page.locator('input[type="radio"]:not([value="initial"])') });
  const count = await painted.count();
  expect(count).toBeGreaterThan(0);
  await expect(painted.locator('image[href^="data:image/webp;base64,"]')).toHaveCount(count);
  const labels = () => picker.getByRole('radio').evaluateAll(inputs => inputs.map(input => input.getAttribute('aria-label')));
  const paintedLabels = await labels();
  await picker.getByRole('button', { name: 'Neon', exact: true }).click();
  expect(await labels()).toEqual(paintedLabels);
  await picker.locator('label').filter({ has: page.locator('input[value="rat"]') }).click();
  await expect(picker.getByText('The Swarmmaster', { exact: true })).toBeVisible();
  await picker.getByRole('button', { name: 'Painted', exact: true }).click();
  const angel = page.locator('label').filter({ has: page.locator('input[value="guardian"]') });
  await angel.click();
  await expect(page.getByText('The Guardian', { exact: true })).toBeVisible();
  await displayName.fill('Night Owl');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Profile saved.', { exact: true })).toBeVisible();
  await open('History');
  await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Night Owl', exact: true })).toBeVisible();
  await expect(page.getByText('Import history', { exact: true })).toBeVisible();
  await expect(displayName).toHaveCount(0);
  await expect(page.getByText('Demo Friday Friends', { exact: true })).toHaveCount(0);
  await open('My playgroups');
  await expect(page.getByText('Demo Friday Friends', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Import history', { exact: true })).toHaveCount(0);
});

test('personal cleanup is developer-only and requires explicit confirmation to clear totals', async ({ page, request }) => {
  const demo = await (await request.get('/test/demo')).json();
  await prepareApp(page);
  await page.addInitScript(session => localStorage.setItem('podyguard.account.session', JSON.stringify(session)),
    { token: demo.token, account: demo.account });
  let submitted = false;
  await page.route('**/api/account/history/cleanup', route => {
    if (route.request().method() === 'POST') {
      submitted = true;
      return route.fulfill({ json: { removed: 0 } });
    }
    return route.fulfill({ json: { games: [], hasTotals: true, revision: 'demo' } });
  });
  await page.goto('/#/history');
  await expect(page.getByText('Import history', { exact: true })).toBeVisible();
  const cleanup = page.getByRole('button', { name: 'Clean up history' });
  await expect(cleanup).toHaveCount(0);
  await page.getByRole('button', { name: /PodyGuard version/ }).click();
  await page.getByRole('button', { name: 'Developer mode off' }).click();
  await page.keyboard.press('Escape');
  await cleanup.click();
  await page.getByRole('button', { name: 'Clear entire history' }).click();
  const confirm = page.getByRole('button', { name: 'Confirm clear history' });
  await expect(confirm).toBeDisabled();
  await page.getByLabel('Type DELETE to confirm').fill('DELETE');
  await expect(confirm).toBeEnabled();
  await page.getByRole('region', { name: 'Developer history cleanup' }).getByRole('button', { name: 'Cancel' }).click();
  await expect(cleanup).toBeVisible();
  expect(submitted).toBe(false);
});
