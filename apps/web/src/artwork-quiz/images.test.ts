/** @vitest-environment jsdom */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ARTWORK_TIMEOUT_MS, loadArtwork, preloadRoundArtwork } from './images';

let images: { onload: (() => void) | null; onerror: (() => void) | null; src: string }[];
beforeEach(() => {
  images = [];
  vi.useFakeTimers();
  vi.stubGlobal('Image', class {
    onload = null; onerror = null; src = ''; naturalWidth = 640;
    decode = vi.fn().mockResolvedValue(undefined);
    constructor() { images.push(this); }
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
it('shares preloads and waits for a successful image load and decode', async () => {
  const promise = loadArtwork('https://images.test/loaded');
  expect(loadArtwork('https://images.test/loaded')).toBe(promise);
  expect(images).toHaveLength(1);
  images[0]!.onload?.();
  await expect(promise).resolves.toBeUndefined();
});
it('rejects failures without hanging the game and allows explicit retries', async () => {
  const promise = loadArtwork('https://images.test/broken');
  const rejection = expect(promise).rejects.toThrow('unavailable');
  images[0]!.onerror?.();
  await rejection;
  const retry = loadArtwork('https://images.test/broken');
  expect(images).toHaveLength(2);
  images[1]!.onload?.();
  await retry;
});
it('times out a stalled request so it can be skipped', async () => {
  const promise = loadArtwork('https://images.test/stalled');
  const rejection = expect(promise).rejects.toThrow('timed out');
  await vi.advanceTimersByTimeAsync(ARTWORK_TIMEOUT_MS);
  await rejection;
});

it('preloads an entire round with bounded concurrency and reuses those downloads', async () => {
  const questions = Array.from({ length: 10 }, (_, index) => ({
    correctCard: { artUrl: `https://images.test/round-${index}-a` },
    incorrectCard: { artUrl: `https://images.test/round-${index}-b` },
  }));
  const preloaded = preloadRoundArtwork(questions);
  const duplicate = preloadRoundArtwork(questions);
  expect(images).toHaveLength(4);
  let completed = 0;
  for (let batch = 0; batch < 5; batch++) {
    const loading = images.slice(completed);
    for (const image of loading) image.onload?.();
    completed += loading.length;
    await vi.advanceTimersByTimeAsync(0);
    expect(images.length - completed).toBeLessThanOrEqual(4);
  }
  await Promise.all([preloaded, duplicate]);
  expect(images).toHaveLength(20);
  await preloadRoundArtwork(questions);
  expect(images).toHaveLength(20);
});
