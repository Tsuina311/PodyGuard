import { TableViewPage } from './table-view/TableViewPage';
import { ToolsPage } from './ToolsPage';
import { GameNightPage } from './game-nights/GameNights';
import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useMatch, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { watchQuickHistory } from './quick-history';
import { checkHealth } from './api';
import { ConnectivityPage } from './ConnectivityPage';
import { FeedbackProvider } from './feedback/FeedbackContext';
import {
  getSessionDiagnosticId,
  recordJoinBreadcrumb,
} from './join-diagnostics';
import {
  KEEP_ALIVE_INTERVAL_MS,
  readLastKeepAlivePingAt,
  shouldSendKeepAlivePing,
  shouldShowWakeScreen,
  writeLastKeepAlivePingAt,
} from './server-wake';
import { HomePage } from './HomePage';
import { SavedPlayersPage } from './SavedPlayersPage';
import { ThemesPage } from './ThemesPage';
import { HostPage } from './HostPage';
import { JoinPage } from './JoinPage';
import { AccountPage } from './AccountPage';
import { AdminPage } from './AdminPage';
import { MatchConfigPage } from './MatchConfigPage';
import { MatchSandboxPage } from './MatchSandboxPage';
import { DisplayLivePage } from './display/DisplayLivePage';
import { DisplayPairPage } from './display/DisplayPairPage';
import { SendToScreenPage } from './link-transfer/SendToScreen';
import { LimitedDisplayPage } from './limited/LimitedDisplayPage';
import { LocalLimitedPage } from './limited/LocalLimitedPage';
import { cx } from './ui/cx';
import { ServerWakeScreen } from './ui/ServerWakeScreen';
import { ButtonEffects } from './ui/ButtonEffects';
import { PageBreadcrumbs } from './ui/PageBreadcrumbs';

function LegacyLimitedDisplayRedirect() {
  const { joinCode = '' } = useParams();
  return <Navigate to={`/display/event/${joinCode}`} replace />;
}

export function App() {
  useEffect(watchQuickHistory, []);
  const { t } = useTranslation();
  // `/match` deliberately shares the player layout so it matches a real phone.
  const host = useMatch('/host/:joinCode');
  const player = useMatch('/e/:joinCode');
  const displayPair = useMatch({ path: '/display', end: true });
  const displayLive = useMatch('/display/live');
  const displayEvent = useMatch('/display/event/:joinCode');
  const displayLegacy = useMatch('/display/:joinCode');
  const publicDisplay = Boolean(
    displayPair || displayLive || displayEvent || displayLegacy,
  );
  const wide = Boolean(host || publicDisplay);
  // Both routes are probed on every render: `||` would skip the second hook.
  const sandbox = useMatch('/match');
  const sandboxConfig = useMatch('/match-config');
  const tools = useMatch('/tools');
  const savedPlayers = useMatch('/players');
  const themes = useMatch('/themes');
  const localLimited = useMatch('/limited');
  const connectivity = useMatch('/connectivity');
  const wakeDemo = useMatch('/wake');
  const artworkQuiz = useMatch('/artwork-quiz');
  const home = useMatch({ path: '/', end: true });
  // /wake is the same screen with no health timer, so the timed cover stays off.
  const localOnly = Boolean(
    sandbox || sandboxConfig || localLimited || connectivity || wakeDemo || artworkQuiz || tools || savedPlayers || themes,
  );
  const serverWake = useServerWake();
  const waking = serverWake.waking && !localOnly;
  const [quizOpen, setQuizOpen] = useState(false);
  const showWake = !localOnly && (waking || quizOpen);
  return (
    <FeedbackProvider>
      <ButtonEffects />
      <div className={cx(
        'bg-deep-space relative',
        tools ? 'h-dvh overflow-hidden' : 'min-h-screen overflow-x-clip',
      )}>
        <div
          aria-hidden
          className="bg-grid pointer-events-none absolute inset-0"
        />
        {showWake ? <ServerWakeScreen serverReady={serverWake.ready} onGameOpen={setQuizOpen} onEnter={() => setQuizOpen(false)} /> : null}
        <main
          inert={showWake}
          className={cx(
            'relative mx-auto flex w-full flex-col',
            player ? 'gap-3' : 'gap-5',
            tools ? 'h-full min-h-0' : 'min-h-screen px-5',
            home ? 'justify-start pb-8' : player ? 'pb-3' : !tools && 'pb-14',
            wide ? 'max-w-7xl justify-start' : 'max-w-2xl',
            !wide && !home && !player && 'justify-start',
          )}
        >
          <PageBreadcrumbs />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/players" element={<SavedPlayersPage />} />
            <Route path="/themes" element={<ThemesPage />} />
            <Route path="/tools" element={<ToolsPage />} />
            <Route path="/watch/:id" element={<TableViewPage />} />
            <Route path="/nights/:id" element={<GameNightPage />} />
            <Route path="/profile" element={<AccountPage key="profile" section="profile" />} />
            <Route path="/history" element={<AccountPage key="history" section="history" />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/playgroups/:playgroupId" element={<AccountPage />} />
            <Route path="/e/:joinCode" element={<JoinPage />} />
            <Route path="/host/:joinCode" element={<HostPage />} />
            <Route path="/connectivity" element={<ConnectivityPage />} />
            <Route path="/wake" element={<ServerWakeScreen switchable serverReady={serverWake.ready} />} />
            <Route path="/artwork-quiz" element={<ServerWakeScreen initiallyPlaying serverReady={serverWake.ready} />} />
            <Route path="/display" element={<DisplayPairPage />} />
            <Route path="/send-to-screen/:id" element={<SendToScreenPage />} />
            <Route path="/display/live" element={<DisplayLivePage />} />
            <Route
              path="/display/event/:joinCode"
              element={<LimitedDisplayPage />}
            />
            <Route
              path="/display/:joinCode"
              element={<LegacyLimitedDisplayRedirect />}
            />
            <Route path="/match" element={<MatchSandboxPage />} />
            <Route path="/match-config" element={<MatchConfigPage />} />
            <Route path="/limited" element={<LocalLimitedPage />} />
            <Route
              path="*"
              element={
                <p className="text-muted text-sm">
                  {t('app.notFound')}{' '}
                  <Link className="text-neon hover:underline" to="/">
                    {t('common.home')}
                  </Link>
                </p>
              }
            />
          </Routes>
        </main>
      </div>
    </FeedbackProvider>
  );
}

/**
 * Cold-start wake screen, then a light shared keepalive while the tab is
 * visible. GitHub Actions also pings on a schedule; phones only fill the gaps
 * and never each open their own hammer.
 */
export function useServerWake(): { waking: boolean; ready: boolean } {
  const isProd = import.meta.env.PROD;
  const [healthOk, setHealthOk] = useState<boolean | null>(isProd ? null : true);
  const [waitedMs, setWaitedMs] = useState(0);

  useEffect(() => {
    if (!isProd) {
      return;
    }
    const started = Date.now();
    let cancelled = false;
    let retryTimer = 0;
    let intervalTimer = 0;
    let waking = true;

    const markWaited = () => {
      if (!cancelled) {
        setWaitedMs(Date.now() - started);
      }
    };

    const probe = async (force: boolean) => {
      if (cancelled) {
        return;
      }
      if (
        !force &&
        !shouldSendKeepAlivePing({
          now: Date.now(),
          lastPingAt: readLastKeepAlivePingAt(),
        })
      ) {
        return;
      }
      // Claim the slot before awaiting so sibling tabs skip this beat.
      writeLastKeepAlivePingAt(Date.now());
      const ok = await checkHealth();
      if (cancelled) {
        return;
      }
      markWaited();
      setHealthOk(ok);
      waking = !ok;
      recordJoinBreadcrumb(
        ok ? 'API_HEALTH_OK' : 'API_HEALTH_FAILED',
        getSessionDiagnosticId(),
      );
      if (!ok) {
        retryTimer = window.setTimeout(() => void probe(true), 2500);
      }
    };

    const onVisible = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      // Force only while the host is down; otherwise honour the shared gap so
      // flipping between apps does not stampede /health.
      void probe(waking);
    };

    const delay = window.setTimeout(markWaited, 800);
    void probe(true);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    intervalTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void probe(false);
      }
    }, KEEP_ALIVE_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(retryTimer);
      window.clearTimeout(delay);
      window.clearInterval(intervalTimer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [isProd]);

  return { waking: shouldShowWakeScreen({ isProd, healthOk, waitedMs }), ready: healthOk === true };
}

