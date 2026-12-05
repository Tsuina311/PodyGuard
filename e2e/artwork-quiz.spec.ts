import { expect, test } from './fixtures';
import { prepareApp } from './helpers';

const artwork = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#314354"/></svg>';

test('the existing loading screen launches a game that survives backend readiness', async ({ page }) => {
  await prepareApp(page);
  let ready = false;
  let healthRequests = 0;
  await page.route('**/api/health', route => {
    healthRequests++;
    return route.fulfill({ json: { ok: ready, database: ready ? 'up' : 'down' } });
  });
  await page.route('https://cards.scryfall.io/**', route => route.fulfill({ contentType: 'image/svg+xml', body: artwork }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Waking the tables' })).toBeVisible();
  await page.getByRole('button', { name: 'Play artwork challenge' }).click();
  const first = page.getByRole('button', { name: 'Artwork 1', exact: true });
  await expect(first).toBeEnabled();
  const prompt = await page.getByRole('region', { name: 'Artwork question' }).getByRole('heading').textContent();
  ready = true;
  await expect(page.getByRole('button', { name: 'Enter application' })).toBeVisible({ timeout: 12_000 });
  expect(healthRequests).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole('region', { name: 'Artwork question' }).getByRole('heading')).toHaveText(prompt!);
  await page.keyboard.press('1');
  await expect(page.getByText('2/10', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Enter application' }).click();
  await expect(page.getByRole('region', { name: 'Artwork question' })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Host event' })).toBeVisible();
});

test.describe('artwork on touch screens', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('plays ten questions and preserves the score into another round', async ({ page }) => {
    await prepareApp(page);
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.route('**/api/health', route => route.fulfill({ json: { ok: false, database: 'down' } }));
    await page.route('https://cards.scryfall.io/**', route => route.fulfill({ contentType: 'image/svg+xml', body: artwork }));
    await page.goto('/#/artwork-quiz');
    for (let index = 0; index < 10; index++) {
      const choice = page.getByRole('button', { name: index === 3 ? 'Artwork 2' : 'Artwork 1', exact: true });
      await expect(choice).toBeEnabled();
      await choice.tap();
      if (index < 9) await expect(page.getByText(`${index + 2}/10`, { exact: false })).toBeVisible();
    }
    const summary = page.getByRole('region', { name: 'Round summary' });
    await expect(summary.getByText('9/10', { exact: true })).toBeVisible();
    await expect(summary.getByRole('article')).toHaveCount(0);
    await page.getByRole('button', { name: 'Learn from this round', exact: true }).tap();
    await expect(page.getByRole('region', { name: 'Learn from this round' }).getByRole('article')).toHaveCount(1);
    const score = await page.evaluate(() => JSON.parse(localStorage.getItem('podyguard.artwork-quiz.v1')!).personalBest);
    await page.getByRole('button', { name: 'Start next round' }).tap();
    await expect(page.getByRole('button', { name: 'Artwork 1', exact: true })).toBeEnabled();
    await expect(page.getByText(String(score), { exact: true })).toBeVisible();
  });

  test('fits both artworks and navigation in portrait and landscape viewports', async ({ page }) => {
    await prepareApp(page);
    await page.route('**/api/health', route => route.fulfill({ json: { ok: true, database: 'up' } }));
    await page.route('https://cards.scryfall.io/**', route => route.fulfill({ contentType: 'image/svg+xml', body: artwork }));
    await page.goto('/#/artwork-quiz');
    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 568, height: 320 }]) {
      await page.setViewportSize(viewport);
      await expect(page.getByRole('button', { name: 'Artwork 1', exact: true })).toBeEnabled();
      await expect.poll(() => page.locator('.artwork-quiz-screen').evaluate(screen => {
        const canvas = screen as HTMLElement;
        const targets = [...canvas.querySelectorAll('.artwork-quiz-choices button, .artwork-quiz-header button')];
        const [first, second] = [...canvas.querySelectorAll('.artwork-quiz-choices button')].map(button => button.getBoundingClientRect());
        const prompt = canvas.querySelector('.artwork-quiz-prompt')?.getBoundingClientRect();
        if (!first || !second || !prompt) return false;
        const portrait = innerHeight > innerWidth;
        const arranged = portrait
          ? first.bottom <= prompt.top && prompt.bottom <= second.top
          : first.right <= second.left && prompt.bottom <= first.top && prompt.bottom <= second.top;
        return arranged && getComputedStyle(canvas).transform === 'none'
          && canvas.scrollHeight <= canvas.clientHeight + 1
          && targets.every(target => {
            const box = target.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && box.left >= -1 && box.top >= -1
              && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
          });
      })).toBe(true);
    }
  });
});
