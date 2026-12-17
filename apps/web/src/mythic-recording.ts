import { parseMythicStats, type MythicTotals } from '@podyguard/shared';

export type RecordingRow = MythicTotals & { second: number; thumbnail: string };

export function readDeckScreen(text: string): MythicTotals | undefined {
  // Profile totals can span many decks and formats. Never attach them to "Best Deck".
  if (/most played format|best deck|average game duration|\bprofile\b/i.test(text)) return;
  const [overall = ''] = text.split(/on the (?:play|draw)/i);
  const title = overall.match(/(?:^|\n)\s*commander\s*[:\-]\s*([^\n]+)/i)?.[1];
  const beforeStats = overall.split(/win\s*rate|\bCards\s+Stats\b/i)[0] ?? '';
  const lines = beforeStats.split('\n').map(line => line.trim()).filter(line =>
    /^[\p{L}][\p{L} ’'.,\-]{2,100}$/u.test(line) &&
    !/^(?:deck|decks|stats|commander|duel commander|cards|overview|playtest|combos|statistics)$/i.test(line));
  const commander = title?.trim() ?? lines.at(-1) ?? '';
  let totals = parseMythicStats(overall).totals;
  if (!totals) {
    // The app also shows values in columns above the labels.
    const columns = overall.match(/\b(\d+)\s+(\d+)\s+(\d+)\s+games?\s+wins?\s+loss(?:es)?\b/i);
    const labels = overall.match(/\b(\d+)\s*games?\s+(\d+)\s*wins?\s+(\d+)\s*loss(?:es)?\b/i);
    const match = columns ?? labels;
    if (!match) return;
    const games = Number(match[1]);
    const wins = Number(match[2]);
    const losses = Number(match[3]);
    if (games < 1 || games > 1000000 || games !== wins + losses) return;
    totals = { wins, losses, draws: 0 };
  }
  return { commander, format: /duel commander/i.test(text) ? 'duel-commander' : 'commander', ...totals };
}

function waitForVideo(video: HTMLVideoElement, event: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(fail, 15000);
    function finish() {
      clearTimeout(timeout);
      video.removeEventListener(event, loaded);
      video.removeEventListener('error', fail);
      signal.removeEventListener('abort', fail);
    }
    function loaded() {
      finish();
      resolve();
    }
    function fail() {
      finish();
      reject(new Error('Could not read the recording. Try an MP4 that plays on this phone.'));
    }
    signal.addEventListener('abort', fail, { once: true });
    video.addEventListener(event, loaded);
    video.addEventListener('error', fail);
  });
}

export async function scanVideo(
  file: File,
  signal: AbortSignal,
  recognize: ((frame: HTMLCanvasElement) => Promise<string>) | undefined,
  onFrame: (second: number, duration: number, row?: RecordingRow) => void,
  onUnreadable: (second: number, thumbnail: string) => void,
) {
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    signal.throwIfAborted();
    const ready = waitForVideo(video, 'loadedmetadata', signal);
    video.src = url;
    await ready;
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0 || duration > 300) {
      throw new Error('Choose a recording up to five minutes long.');
    }
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1800 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d')!;
    const thumb = document.createElement('canvas');
    thumb.width = 320;
    thumb.height = Math.round(canvas.height * thumb.width / canvas.width);
    const preview = thumb.getContext('2d', { willReadFrequently: true })!;
    let previous: Uint8ClampedArray | undefined;
    for (let second = 0; second < duration; second++) {
      signal.throwIfAborted();
      const seek = waitForVideo(video, 'seeked', signal);
      video.currentTime = Math.min(second + 0.5, duration * 0.99);
      await seek;
      preview.drawImage(video, 0, 0, thumb.width, thumb.height);
      const pixels = preview.getImageData(0, 0, thumb.width, thumb.height).data;
      // Ignore the phone status bar and small changes like the recording timer.
      let changes = 0;
      if (previous) {
        for (let i = thumb.width * 4 * Math.floor(thumb.height * 0.06); i < pixels.length; i += 4) {
          if (Math.abs(pixels[i + 1]! - previous[i + 1]!) > 35) changes++;
        }
        if (changes < pixels.length / 4 * 0.002) {
          onFrame(second, duration);
          continue;
        }
      }
      previous = pixels;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      let result: MythicTotals | undefined;
      if (recognize) {
        try {
          result = readDeckScreen(await recognize(canvas));
        } catch {
          // A platform may expose TextDetector without an installed language model.
          recognize = undefined;
        }
      }
      signal.throwIfAborted();
      const thumbnail = thumb.toDataURL('image/jpeg', 0.8);
      if (!result) onUnreadable(second, thumbnail);
      onFrame(second, duration, result && { ...result, second, thumbnail });
    }
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
