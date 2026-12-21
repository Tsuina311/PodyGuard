import { expect, test, type Page } from './fixtures';
import { openQuickPlaySetup } from './helpers';

async function startPortraitDuel(page: Page) {
  await page.setViewportSize({ width: 390, height: 660 });
  await openQuickPlaySetup(page, { baseModeLabel: 'Duel', commanderRules: false });
  await page.getByPlaceholder('Player 1').fill('Ada');
  await page.getByPlaceholder('Player 2').fill('Bea');
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await page.getByRole('button', { name: 'Reveal starting player' }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.evaluate(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
  });
  await page.getByTitle('Show seat controls', { exact: true }).click();
  await page.getByTitle('Match menu', { exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Match menu', exact: true });
  await menu.getByRole('button', { name: 'Change layout', exact: true }).click();
  await menu.getByRole('button', { name: /^Portrait/ }).click();
  await expect(page.locator('[data-board-layout="portrait"]').first()).toBeVisible();
  await menu.getByRole('button', { name: 'Close', exact: true }).click();
}

test('portrait tracker centers the dungeon cards and keeps the full cards visible', async ({ page }) => {
  // Measure the settled geometry, without pointer hover/press lift animations.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('podyguard-theme', 'sunset'));
  await startPortraitDuel(page);
  await page.getByTitle('Show seat controls', { exact: true }).click();
  await page.getByRole('button', { name: /^Dungeon and initiative for Ada/ }).click();
  const dungeon = page.getByRole('dialog', { name: 'Dungeon for Ada', exact: true });
  const cards = dungeon.getByRole('img');
  await expect(cards).toHaveCount(4);

  for (const viewport of [
    { width: 390, height: 660 },
    { width: 430, height: 540 },
  ]) {
    await page.setViewportSize(viewport);
    const [first, second, third, fourth] = await cards.evaluateAll(images =>
      images.map(image => {
        const { x, y, width, height } = image.closest('button')!.getBoundingClientRect();
        return { x, y, width, height };
      }),
    );
    for (const card of [first!, second!, third!, fourth!]) {
      expect(Math.abs(card.width / card.height - 488 / 636)).toBeLessThan(0.02);
      expect(card.y).toBeGreaterThanOrEqual(0);
      expect(card.y + card.height).toBeLessThanOrEqual(viewport.height);
    }
    expect(first!.y).toBeCloseTo(second!.y, 0);
    expect(third!.y).toBeCloseTo(fourth!.y, 0);
    expect(first!.x).toBeCloseTo(third!.x, 0);
    expect(second!.x).toBeCloseTo(fourth!.x, 0);
    expect(Math.abs(first!.x + second!.x + second!.width - viewport.width)).toBeLessThan(2);
  }

  await dungeon.getByRole('button', { name: 'Lost Mine of Phandelver', exact: true }).click();
  await expect(dungeon.getByRole('button', { name: /Cave Entrance/ })).toBeVisible();
  await dungeon.getByRole('button', { name: /Cave Entrance/ }).click();
  await expect(dungeon.locator('[aria-current="step"]')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sunset');
  await expect(dungeon.locator('rect[role="button"]').first()).toHaveCSS('stroke', 'rgb(165, 232, 160)');
  await dungeon.getByRole('button', { name: 'Close dungeon', exact: true }).click();
  await expect(dungeon).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTitle('Show seat controls', { exact: true })).toBeVisible();
  const dungeonButton = page.getByRole('button', { name: /^Dungeon and initiative for Ada/ });
  await expect(dungeonButton).toBeVisible();
  await dungeonButton.click();
  await expect(dungeon.locator('[aria-current="step"]')).toBeVisible();
  await dungeon.getByRole('button', { name: 'Close dungeon', exact: true }).click();

  await page.keyboard.press('Escape');
  await page.getByTitle('Show seat controls', { exact: true }).click();
  const beaMarker = page.getByRole('button', { name: /^Dungeon and initiative for Bea/ });
  await beaMarker.click();
  const beaDungeon = page.getByRole('dialog', { name: 'Dungeon for Bea', exact: true });
  await beaDungeon.getByRole('button', { name: 'Undercity', exact: true }).click();
  await beaDungeon.getByRole('button', { name: 'Take initiative & enter Undercity', exact: true }).click();
  await beaDungeon.getByRole('button', { name: 'Close dungeon', exact: true }).click();
  await page.keyboard.press('Escape');

  await expect(beaMarker).toHaveAttribute('aria-pressed', 'true');
  await expect(dungeonButton).toHaveCSS('color', 'rgb(165, 232, 160)');
  await expect(beaMarker).toHaveCSS('color', 'rgb(255, 220, 131)');
});

test('the portrait life keypad faces the selected player', async ({ page }) => {
  await startPortraitDuel(page);
  const upper = page.locator('article[data-seat-id]').nth(0);
  const lower = page.locator('article[data-seat-id]').nth(1);
  for (const { seat, action, player, digit, total, turned } of [
    { seat: upper, action: 'Add', player: 'Ada', digit: '5', total: '25', turned: true },
    { seat: lower, action: 'Remove', player: 'Bea', digit: '3', total: '17', turned: false },
  ]) {
    await seat.getByRole('button', { name: new RegExp(`^${action} 1 life`) }).click({ delay: 550 });
    const keypad = page.getByRole('dialog', { name: `${action} life for ${player}`, exact: true });
    await expect(keypad).toBeVisible();
    const one = await keypad.getByRole('button', { name: '1', exact: true }).boundingBox();
    const nine = await keypad.getByRole('button', { name: '9', exact: true }).boundingBox();
    expect(one!.x > nine!.x).toBe(turned);
    expect(one!.y > nine!.y).toBe(turned);
    await keypad.getByRole('button', { name: digit, exact: true }).click();
    await keypad.getByRole('button', { name: `${action} ${digit}`, exact: true }).click();
    await expect(seat.getByText(total, { exact: true })).toBeVisible();
  }
});

test('counter artwork loads before the counter menu opens', async ({ page }) => {
  await startPortraitDuel(page);
  const counters = page.getByRole('dialog', { name: 'Counters for Ada', exact: true });
  await expect(counters).toHaveCount(0);
  await expect.poll(() => page.evaluate(() =>
    performance.getEntriesByType('resource')
      .filter(({ name }) => new URL(name).pathname.includes('/counter-art/'))
      .map(({ name }) => new URL(name).pathname.split('/').at(-1))
      .sort(),
  )).toEqual([
    'acorn.jpg', 'energy.jpg', 'experience.jpg', 'gate.jpg', 'hit.svg',
    'poison.jpg', 'rad.jpg', 'ring.jpg', 'speed.png', 'tax.jpg', 'ticket.jpg',
  ]);

  const showControls = page.getByTitle('Show seat controls', { exact: true });
  if (await showControls.isVisible()) await showControls.click();
  await page.getByRole('button', { name: 'Open counters for Ada', exact: true }).click();
  await expect(counters).toBeVisible();
  await expect.poll(() => counters.locator('img').evaluateAll(images =>
    images.length > 0 && images.every((image) =>
      image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0),
  )).toBe(true);
});

for (const playerCount of [2, 3, 4, 5, 6]) {
  test(`${playerCount}-player cards keep counters left and actions right when enlarged`, async ({ page }) => {
    if (playerCount === 2) {
      await startPortraitDuel(page);
    } else {
      await page.setViewportSize({ width: 390, height: 660 });
      await openQuickPlaySetup(page, { baseModeLabel: 'Multiplayer', commanderRules: false });
      await page.getByText('Change mode or seats', { exact: true }).click();
      await page.getByRole('button', { name: String(playerCount), exact: true }).click();
      for (let index = 1; index <= playerCount; index += 1) {
        await page.getByPlaceholder(`Player ${index}`).fill(`Seat ${index}`);
      }
      await page.getByRole('button', { name: 'Start game', exact: true }).click();
      await page.getByRole('button', { name: 'Reveal starting player' }).click();
      await page.getByRole('button', { name: 'Start', exact: true }).click();
    }

    const seats = page.locator('article[data-seat-id]');
    const show = page.getByTitle('Show seat controls', { exact: true });
    const first = seats.first();
    const lifeTotal = first.locator('.life-total');
    await expect(lifeTotal).toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    await expect.poll(() => lifeTotal.evaluate(total => parseFloat(getComputedStyle(total).webkitTextStrokeWidth))).toBeGreaterThan(0);
    const grid = first.locator('.player-card__controls');
    const unusedCounter = grid.getByRole('button', { name: /^Open counters for/ });
    const makeMonarch = grid.getByRole('button', { name: /^Make .* the monarch$/ });
    await expect(seats).toHaveCount(playerCount);
    await expect(show).toBeVisible();
    await expect.poll(() => show.evaluate((dial, count) => {
      const box = dial.getBoundingClientRect();
      if (count % 2 === 0) {
        return Math.abs(box.x + box.width / 2 - innerWidth / 2) < 2
          && Math.abs(box.y + box.height / 2 - innerHeight / 2) < 2;
      }
      return [...document.querySelectorAll('article[data-seat-id]')].every(seat => {
        const card = seat.getBoundingClientRect();
        // An odd-player dial should clear each card entirely, even on a turned board.
        return box.right <= card.left || box.left >= card.right
          || box.bottom <= card.top || box.top >= card.bottom;
      });
    }, playerCount)).toBe(true);

    await expect(unusedCounter).toHaveCount(0);
    await expect(makeMonarch).toHaveCount(0);

    await show.click();
    const menuButton = page.getByTitle('Match menu', { exact: true });
    const closeButton = page.getByTitle('Close', { exact: true });
    await expect(show).toHaveCount(0);
    await expect(menuButton).toBeVisible();
    await expect(closeButton).toHaveCount(0);
    const dismissArea = first.getByRole('button', { name: /^Add 1 life/ });
    const dismissAtLife = async () => {
      const bounds = (await dismissArea.boundingBox())!;
      await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    };
    await expect(dismissArea).toHaveCSS('pointer-events', 'none');
    await dismissAtLife();
    expect(await dismissArea.getAttribute('data-glass-press')).toBeNull();
    await expect(show).toBeVisible();
    await expect(first.getByText('20', { exact: true })).toBeVisible();
    await dismissArea.click();
    await expect(first.getByText('21', { exact: true })).toBeVisible();
    await first.getByRole('button', { name: /^Remove 1 life/ }).click();
    await show.click();
    await expect.poll(() => seats.evaluateAll(cards => cards.every(card => {
      const face = card.querySelector<HTMLElement>('.player-card__face')!;
      const left = card.querySelector<HTMLElement>('.player-card__controls--left')!;
      const right = card.querySelector<HTMLElement>('.player-card__controls--right')!;
      const buttons = Array.from(card.querySelectorAll<HTMLButtonElement>('.player-card__controls button'));
      const actions = Array.from(right.querySelectorAll('button'));
      return left.offsetLeft <= 3
        && Math.abs(right.offsetLeft - face.clientWidth) <= 3
        && Math.abs(left.offsetTop - face.clientHeight / 2) <= 2
        && Math.abs(right.offsetTop - face.clientHeight / 2) <= 2
        && (face.clientHeight <= 196 || actions.every(button => Math.abs(button.offsetLeft - (actions[0]?.offsetLeft ?? 0)) <= 1))
        && [left, right].every(grid => grid.scrollHeight <= grid.clientHeight && grid.scrollWidth <= grid.clientWidth)
        && buttons.every(button => Math.min(button.offsetWidth, button.offsetHeight) >= 44);
    }))).toBe(true);
    await expect(unusedCounter).toBeVisible();
    await makeMonarch.click();
    await expect(menuButton).toBeVisible();
    await dismissAtLife();
    await expect(show).toBeVisible();
    const monarch = grid.getByRole('button', { name: /^.* is the monarch$/ });
    await expect(monarch).toBeVisible();
    await expect.poll(() => monarch.evaluate(button => button.getBoundingClientRect().width)).toBeLessThan(44);
    await expect(unusedCounter).toHaveCount(0);

    await show.click();
    await expect.poll(() => monarch.evaluate(button => button.getBoundingClientRect().width)).toBeGreaterThanOrEqual(44);
    await unusedCounter.click();
    await expect(page.getByRole('dialog', { name: /^Counters for/ })).toBeVisible();
    await page.getByRole('button', { name: 'Close counters', exact: true }).click();

    // Every seat must receive real pointer clicks, including both rows of a
    // six-player board with the same rotated geometry used by Emperor.
    for (let index = 1; index < playerCount; index++) {
      if (await show.isVisible()) await show.click();
      await seats.nth(index).getByRole('button', { name: /^Open counters for/ }).click();
      await expect(page.getByRole('dialog', { name: /^Counters for/ })).toBeVisible();
      await page.getByRole('button', { name: 'Close counters', exact: true }).click();
    }
  });
}

for (const mode of ['Duel', 'Multiplayer']) {
  test(`${mode} commander seats show names before selection and fit every revealed control`, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 660 });
    await openQuickPlaySetup(page, { baseModeLabel: mode, commanderRules: true });
    const names = mode === 'Duel' ? ['Ada', 'Bea'] : ['Ada', 'Bea', 'Cam', 'Dee'];
    for (const [index, name] of names.entries()) {
      await page.getByPlaceholder(`Player ${index + 1}`).fill(name);
    }
    await page.getByRole('button', { name: 'Start game', exact: true }).click();
    await page.getByRole('button', { name: 'Reveal starting player' }).click();
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.evaluate(async () => {
      if (document.fullscreenElement) await document.exitFullscreen();
    });
    const seats = page.locator('article[data-seat-id]');
    await expect(seats).toHaveCount(names.length);
    for (const [index, name] of names.entries()) {
      await expect(seats.nth(index).getByText(name, { exact: true })).toBeVisible();
    }
    if (mode === 'Duel') {
      for (const button of await seats.locator('[data-life-button]').all()) {
        const padding = await button.evaluate(element => {
          const style = getComputedStyle(element);
          return Math.max(parseFloat(style.paddingTop), parseFloat(style.paddingBottom));
        });
        expect(padding).toBeGreaterThanOrEqual(24);
      }
    }
    await page.getByTitle('Show seat controls', { exact: true }).click();
    // The rotated sheet must keep both ends of the grid inside its scroll area.
    await seats.first().getByRole('button', { name: 'Open counters for Ada' }).click();
    const sheet = page.getByRole('dialog', { name: 'Counters for Ada', exact: true });
    const cards = sheet.getByRole('group');
    await expect(cards).toHaveCount(11);
    await expect.poll(() => cards.evaluateAll(items => {
      const grid = items[0]!.parentElement!.getBoundingClientRect();
      return items.every(item => {
        const card = item.getBoundingClientRect();
        return card.top >= grid.top - 1 && card.bottom <= grid.bottom + 1
          && card.left >= grid.left - 1 && card.right <= grid.right + 1;
      });
    })).toBe(true);
    await sheet.getByRole('button', { name: 'Close counters' }).click();
    await page.getByTitle('Match menu', { exact: true }).click();
    const menu = page.getByRole('dialog', { name: 'Match menu', exact: true });
    await menu.getByRole('button', { name: 'Change layout', exact: true }).click();
    await menu.getByRole('button', { name: mode === 'Duel' ? /^Portrait/ : /^Around the table/ }).click();
    await menu.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByTitle('Show seat controls', { exact: true }).click();
    await expect.poll(() => seats.evaluateAll(cards => cards.every(card => {
      const face = card.querySelector<HTMLElement>('.player-card__face')!;
      const grids = Array.from(face.querySelectorAll<HTMLElement>('.player-card__controls'));
      const buttons = grids.flatMap(grid => Array.from(grid.querySelectorAll('button')));
      const bounds = face.getBoundingClientRect();
      return grids.every(grid => grid.scrollHeight <= grid.clientHeight && grid.scrollWidth <= grid.clientWidth)
        && buttons.every(button => {
          const box = button.getBoundingClientRect();
          return Math.min(box.width, box.height) >= 44
            && box.left >= bounds.left - 1 && box.right <= bounds.right + 1
            && box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1
            && buttons.every(other => {
              if (other === button) return true;
              const next = other.getBoundingClientRect();
              return box.right <= next.left + 1 || box.left >= next.right - 1
                || box.bottom <= next.top + 1 || box.top >= next.bottom - 1;
            });
        });
    }))).toBe(true);
    await page.screenshot({ path: info.outputPath('commander-controls.png') });
    const positions = () => seats.evaluateAll(cards => cards.map(card => {
      const { x, y, width, height } = card.getBoundingClientRect();
      return [card.getAttribute('data-seat-id'), x, y, width, height];
    }));
    const before = await positions();
    await seats.first().getByRole('button', { name: 'No commander damage on Ada' }).click();
    await expect(seats.first().getByRole('button', { name: 'Close commander damage' })).toBeVisible();
    expect(await positions()).toEqual(before);
    await expect(seats.locator('[data-life-button]')).toHaveCount(0);
    for (const [index, name] of names.entries()) {
      if (!index) continue;
      const source = seats.nth(index);
      await source.getByRole('button', { name: new RegExp('^Add commander damage from ' + name) }).click();
      await source.getByRole('button', { name: new RegExp('^Remove commander damage from ' + name) }).click();
    }
    await seats.nth(1).getByRole('button', { name: /^Add commander damage from Bea/ }).click();
    await seats.first().getByRole('button', { name: 'Close commander damage' }).click();
    const shortcut = seats.first().getByRole('button', { name: /^Highest commander damage on Ada/ });
    await expect.poll(() => shortcut.evaluate(button => {
      const { width, height } = button.getBoundingClientRect();
      return Math.min(width, height);
    })).toBeGreaterThanOrEqual(44);
    await shortcut.click();
    await seats.nth(1).getByRole('button', { name: /^Remove commander damage from Bea/ }).click();
    await seats.first().getByRole('button', { name: 'Close commander damage' }).click();
    await page.getByTitle('Show seat controls', { exact: true }).click();
    await seats.first().getByRole('button', { name: 'Select commander for Ada', exact: true }).click();
    const picker = page.getByRole('dialog', { name: 'Select commander for Ada', exact: true });
    await expect(picker).toBeVisible();
    if (mode === 'Multiplayer') {
      const cards = Array.from({ length: 8 }, (_, index) => ({
        name: 'Zur ' + index, cardId: 'zur-' + index, oracleId: 'oracle-' + index,
        typeLine: 'Legendary Creature — Human Wizard', oracleText: '', keywords: [],
        artCropUri: '/counter-art/energy.jpg',
      }));
      await page.route('**/api/scryfall/commanders?**', route => route.fulfill({ json: { cards } }));
      await page.route('**/api/scryfall/artwork?**', route => route.fulfill({ json: { artwork: [] } }));
      const search = picker.getByRole('textbox');
      await search.fill('zur');
      // Model a keyboard that pans and shrinks only the visual viewport.
      await page.evaluate(() => {
        const viewport = window.visualViewport!;
        Object.defineProperties(viewport, {
          height: { value: 330, configurable: true },
          offsetTop: { value: 40, configurable: true },
        });
        viewport.dispatchEvent(new Event('resize'));
      });
      const save = picker.getByRole('button', { name: 'Save', exact: true });
      const first = picker.getByRole('button', { name: /^Zur 0/ });
      await expect(first).toBeVisible();
      for (const control of [search, first, save]) {
        const box = (await control.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(390);
        expect(box.y).toBeGreaterThanOrEqual(40);
        expect(box.y + box.height).toBeLessThanOrEqual(370);
        expect(box.width).toBeGreaterThan(box.height);
      }
      await picker.getByRole('button', { name: /^Zur 7/ }).click();
      await save.click();
      await expect(picker).toHaveCount(0);
      await expect(seats.first().locator('img[src="/counter-art/energy.jpg"]')).toBeVisible();
    }
  });
}
