/** @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { checkHealth } from './api';
import { useServerWake } from './App';

vi.mock('./api', async importOriginal => ({ ...await importOriginal<typeof import('./api')>(), checkHealth: vi.fn() }));
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
it('continues independent health retries and reports readiness without a game dependency', async () => {
  vi.stubEnv('PROD', true);
  vi.useFakeTimers();
  vi.mocked(checkHealth).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const { result } = renderHook(useServerWake);
  await act(async () => { await Promise.resolve(); });
  expect(result.current).toEqual({ waking: true, ready: false });
  await act(async () => { await vi.advanceTimersByTimeAsync(2500); });
  expect(checkHealth).toHaveBeenCalledTimes(2);
  expect(result.current).toEqual({ waking: false, ready: true });
});
