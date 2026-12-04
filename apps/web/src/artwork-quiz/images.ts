const cache = new Map<string, Promise<void>>();
const pending = new Map<string, Promise<void>>();
const queue: { url: string; done: () => void }[] = [];
let activePreloads = 0;
export const ARTWORK_TIMEOUT_MS = 12_000;

function drainPreloads() {
  while (activePreloads < 4 && queue.length) {
    const task = queue.shift()!;
    activePreloads++;
    void loadArtwork(task.url).catch(() => undefined).finally(() => {
      activePreloads--;
      pending.delete(task.url);
      task.done();
      drainPreloads();
    });
  }
}

/** Four background downloads at a time; the visible pair loads directly with priority. */
export function preloadRoundArtwork(questions: readonly { correctCard: { artUrl: string }; incorrectCard: { artUrl: string } }[]): Promise<void> {
  const urls = new Set(questions.flatMap(question => [question.correctCard.artUrl, question.incorrectCard.artUrl]));
  return Promise.all([...urls].map(url => {
    if (cache.has(url)) return cache.get(url)!.catch(() => undefined);
    const existing = pending.get(url);
    if (existing) return existing;
    const promise = new Promise<void>(done => queue.push({ url, done }));
    pending.set(url, promise);
    drainPreloads();
    return promise;
  })).then(() => undefined);
}

/** Only image CDN traffic at runtime; decoding completes before the artwork is presented. */
export function loadArtwork(url: string): Promise<void> {
  const cached = cache.get(url);
  if (cached) return cached;
  const promise = new Promise<void>((resolve, reject) => {
    const image = new Image();
    const timer = window.setTimeout(() => finish(new Error('Artwork timed out')), ARTWORK_TIMEOUT_MS);
    let finished = false;
    function finish(error?: Error) {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      if (error) { image.src = ''; reject(error); }
      else resolve();
    }
    image.onload = () => {
      if (!image.naturalWidth) { finish(new Error('Empty artwork')); return; }
      // Some browsers do not implement decode; onload still guarantees a complete image.
      if (image.decode) void image.decode().then(() => finish(), () => finish(new Error('Artwork decode failed')));
      else finish();
    };
    image.onerror = () => finish(new Error('Artwork unavailable'));
    image.src = url;
  });
  cache.set(url, promise);
  // Failed images may be retried explicitly. Bound bookkeeping during long voluntary sessions.
  void promise.catch(() => cache.delete(url));
  if (cache.size > 200) cache.delete(cache.keys().next().value!);
  return promise;
}
