import { ServerReady } from './server-ready';
import { useSavedPlayers } from './use-saved-players';
import { HostOverviewBar, type HostTab, type HostView } from './HostOverviewBar';
import { HostPlayersPanel } from './HostPlayersPanel';
import { MatchPreviewPanel } from './game-nights/MatchPreviewPanel';
import { Agreement } from './game-nights/Agreement';
import type { MatchPreview } from '@podyguard/shared';
import { request } from './api';
import { useContext, useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type {
  EventSnapshot,
  EventMetrics,
  PublicEvent,
  PublicParticipant,
  PublicTable,
  SeriesLength,
} from '@podyguard/shared';
import {
  ASSASSIN_POD_SIZES,
  defaultGameDurationSeconds,
  parseEventOperationMode,
  poolShortLabel,
  tableAvailabilityHint,
  TREACHERY_POD_SIZES,
  usesCommanderRules,
} from '@podyguard/shared';
import { countByStatus, queueByWait } from './match-view';
import { removeInactiveEventShortcuts } from './recent-events';
import { eventHasLimitedQueues } from './event-mode';
import {
  shouldShowConstructedHostMatching,
  shouldShowLimitedHostPanel,
} from './event-screens';
import {
  ApiError,
  cancelEvent,
  clearHostToken,
  fillTablesWithBots,
  getEventMetrics,
  listParticipants,
  listTables,
  loadAccountToken,
  loadHostToken,
  matchNow,
  removeParticipant,
  reportTournamentResult,
  saveHostToken,
  setTableStatus,
  setTournamentMatchBestOf,
  startTable,
  startTournament,
  finishTable,
  cancelTable,
  updateMatchSettings,
  unlockHost,
  verifyHostToken,
} from './api';
import {
  isLocalHostname,
  lanHostFromBuild,
  playerJoinUrl,
  resolvePlayerLinkParts,
} from './join-url';
import { Badge, statusTone } from './ui/Badge';
import { Button } from './ui/Button';
import { Field } from './ui/Field';
import { JoinQr } from './ui/JoinQr';
import { Panel } from './ui/Panel';
import { ThemeToggleCorner } from './ui/ThemeToggle';
import { WaitTime } from './ui/WaitTime';
import { useEventLive } from './useEventLive';
import { ChallengePackEditor } from './ChallengePackEditor';
import { HostMetrics } from './HostMetrics';
import { TournamentPanel } from './tournament/TournamentPanel';
import { LimitedHostPanel } from './limited/LimitedHostPanel';
import { RoundHostPanel } from './rounds/RoundHostPanel';
import { HostDisplaysPanel } from './display/HostDisplaysPanel';
import { managedDisplayPairPath } from './display/DisplayPairPage';
import { EventDisplayContent } from './limited/LimitedDisplayPage';
import { JoinPage } from './JoinPage';
import { cx } from './ui/cx';
import { LIMITED_MODE_LABELS, limitedSessionInProgress } from './limited/limited-view';

export function HostPage() {
  const serverReady = useContext(ServerReady);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { joinCode = '' } = useParams();
  const code = joinCode.toUpperCase();
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [participants, setParticipants] = useState<PublicParticipant[]>([]);
  const [tables, setTables] = useState<PublicTable[]>([]);
  const [limitedSnapshot, setLimitedSnapshot] = useState<EventSnapshot | null>(null);
  const [hostPin, setHostPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<MatchPreview | null>(null);
  const [matchNotice, setMatchNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<EventMetrics | null>(null);
  const [hoursDraft, setHoursDraft] = useState('24');
  const [removeArmed, setRemoveArmed] = useState<string | null>(null);
  const [cancelArmed, setCancelArmed] = useState(false);
  const [search, setSearch] = useSearchParams();
  const requestedTab = search.get('tab');
  const tab: HostTab = requestedTab === 'play' || requestedTab === 'overview' || requestedTab === 'join'
    ? requestedTab
    : 'desk';
  const openTab = useCallback((next: HostTab) => {
    setLinkError(null);
    setSearch(next === 'desk' ? {} : { tab: next }, { replace: true });
    window.scrollTo({ top: 0 });
  }, [setSearch]);
  const [view, setView] = useState<HostView>('tables');
  const [playTrackerActive, setPlayTrackerActive] = useState(false);
  const [displayRefreshKey, setDisplayRefreshKey] = useState(0);
  const hasPlayerSeat = useSavedPlayers().some(saved =>
    saved.joinCode === code && saved.players.some(player => player.scope === ''),
  );

  const openDesk = useCallback(() => {
    setView('tables');
    openTab('desk');
  }, [openTab]);

  const onPlayTrackerActiveChange = useCallback((active: boolean) => {
    setPlayTrackerActive(active);
  }, []);

  const refresh = useCallback(async () => {
    const [roster, tableList] = await Promise.all([
      listParticipants(code),
      listTables(code),
    ]);
    setParticipants(roster.participants);
    setTables(tableList.tables);
  }, [code]);

  const refreshMetrics = useCallback(async (token: string) => {
    try {
      const result = await getEventMetrics(code, token);
      setMetrics(result.metrics);
    } catch {
      /* host token may not be ready yet */
    }
  }, [code]);

  const onSnapshot = useCallback(
    (snapshot: EventSnapshot) => {
      setEvent(snapshot.event);
      setParticipants(snapshot.participants);
      setTables(snapshot.tables);
      setLimitedSnapshot(snapshot);
      setDisplayRefreshKey((n) => n + 1);
    },
    [],
  );

  useEventLive(code, Boolean(event), onSnapshot);

  const canVerify = serverReady || event !== null;
  useEffect(() => {
    if (!canVerify) return;
    const token = loadHostToken(code) ?? loadAccountToken();
    if (!token) {
      return;
    }
    let cancelled = false;
    void verifyHostToken(code, token)
      .then(async (result) => {
        if (cancelled) {
          return;
        }
        setHostToken(token);
        setEvent(result.event);
        await refresh();
        await refreshMetrics(token);
      })
      .catch((caught) => {
        // The PIN form is the way back in, so drop the key the server refused
        // rather than retrying it on every visit.
        const missing = caught instanceof ApiError && caught.status === 404 && caught.code === 'EVENT_NOT_FOUND';
        if (missing) removeInactiveEventShortcuts(code);
        if (caught instanceof ApiError && (missing || caught.status === 401 || caught.status === 403) && loadHostToken(code) === token) {
          clearHostToken(code);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [code, refresh, refreshMetrics, canVerify]);

  useEffect(() => {
    if (event) {
      setHoursDraft(String(event.lifetimeHours));
    }
  }, [event]);

  async function onUnlock(submit: FormEvent) {
    submit.preventDefault();
    if (!serverReady || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await unlockHost(code, hostPin);
      saveHostToken(result.event.joinCode, result.hostToken, result.event.name);
      setHostToken(result.hostToken);
      setEvent(result.event);
      await refresh();
      await refreshMetrics(result.hostToken);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 404 && caught.code === 'EVENT_NOT_FOUND') {
        removeInactiveEventShortcuts(code);
      }
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.unlockHost'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onToggleTable(table: PublicTable) {
    if (!hostToken) {
      return;
    }
    const next = table.status === 'disabled' ? 'free' : 'disabled';
    setError(null);
    try {
      await setTableStatus(code, hostToken, table.id, next);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.updateTable'),
      );
    }
  }

  async function onStartTable(table: PublicTable) {
    if (!hostToken) {
      return;
    }
    setError(null);
    try {
      await startTable(code, hostToken, table.id);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.startGame'),
      );
    }
  }

  async function onStartAllTables() {
    if (!hostToken) {
      return;
    }
    const readyTables = tables.filter((table) => table.podStatus === 'formed');
    if (readyTables.length === 0) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Tournament state is a bracket document; starting sequentially keeps
      // each match transition based on the state written by the previous one.
      for (const table of readyTables) {
        await startTable(code, hostToken, table.id);
      }
      await refresh();
    } catch (caught) {
      await refresh();
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.startAllGames'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onFinishTable(table: PublicTable) {
    if (!hostToken) {
      return;
    }
    setError(null);
    try {
      await finishTable(code, hostToken, table.id);
      await refresh();
      await refreshMetrics(hostToken);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.finishTable'),
      );
    }
  }

  async function onCancelTable(table: PublicTable) {
    if (!hostToken) {
      return;
    }
    setError(null);
    try {
      await cancelTable(code, hostToken, table.id);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.cancelPod'),
      );
    }
  }

  /*
    Two taps, because a name is all the host has to go on and the player behind
    it does not get a say: the first tap arms the row, the second one drops it.
  */
  async function onRemovePlayer(row: PublicParticipant) {
    if (!hostToken) {
      return;
    }
    if (removeArmed !== row.id) {
      setRemoveArmed(row.id);
      return;
    }
    setRemoveArmed(null);
    setError(null);
    try {
      await removeParticipant(code, hostToken, row.id);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.removePlayer'),
      );
    }
  }

  async function onCancelEvent() {
    if (!hostToken) {
      return;
    }
    if (!cancelArmed) {
      setCancelArmed(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await cancelEvent(code, hostToken);
      clearHostToken(code);
      removeInactiveEventShortcuts(code);
      void navigate('/', { replace: true });
    } catch (caught) {
      setCancelArmed(false);
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.cancelEvent'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onToggleSetting(
    patch: {
      allowThreePods?: boolean;
      allowFivePods?: boolean;
      preferredPodSize?: number;
      lifetimeHours?: number;
      showReturningPlayerSuggestions?: boolean;
    },
  ) {
    if (!hostToken) {
      return;
    }
    setError(null);
    try {
      const result = await updateMatchSettings(code, hostToken, patch);
      setEvent(result.event);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.updateSettings'),
      );
    }
  }

  async function onPreviewMatch() {
    if (!hostToken) return;
    setBusy(true);
    setError(null);
    try {
      setPreview(await request<MatchPreview>(`/events/${code}/match-preview`, {
        headers: { Authorization: `Bearer ${hostToken}` },
      }));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not preview pods.');
    } finally {
      setBusy(false);
    }
  }

  async function onMatch() {
    if (!hostToken) {
      return;
    }
    setBusy(true);
    setError(null);
    setMatchNotice(null);
    try {
      const result = await matchNow(code, hostToken);
      setPreview(null);
      setMatchNotice(result.pods.length === 0
        ? t('host.noMatches', { defaultValue: 'No tables could be formed. Check that enough compatible players are ready and a table is free.' })
        : t('host.matchesFormed', { count: result.pods.length, defaultValue: '{{count}} table(s) formed. Start a game when everyone is seated.' }));
      await refresh();
      await refreshMetrics(hostToken);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.matchTables'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onStartTournament() {
    if (!hostToken) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await startTournament(code, hostToken);
      setEvent(result.event);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.startTournament'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onTournamentWinner(
    matchId: string,
    winnerParticipantId: string,
    expectedGameId: string,
  ) {
    if (!hostToken) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await reportTournamentResult(
        code,
        hostToken,
        matchId,
        winnerParticipantId,
        expectedGameId,
      );
      setEvent(result.event);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.tournamentResult'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onTournamentBestOf(matchId: string, bestOf: SeriesLength) {
    if (!hostToken) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await setTournamentMatchBestOf(
        code,
        hostToken,
        matchId,
        bestOf,
      );
      setEvent(result.event);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.tournamentBestOf'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onFillBots() {
    if (!hostToken) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await fillTablesWithBots(code, hostToken);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t('common.errors.fillBots'),
      );
    } finally {
      setBusy(false);
    }
  }

  const joinCodeValue = event?.joinCode ?? code;
  const isProduction = import.meta.env.PROD;
  const publicOrigin = import.meta.env.VITE_PUBLIC_ORIGIN;
  const copyLinkParts =
    typeof window === 'undefined'
      ? null
      : resolvePlayerLinkParts(window.location, {
          lanHost: lanHostFromBuild(),
          publicSiteUrl: publicOrigin,
          isProduction,
          forPhoneQr: false,
        });
  const phoneLinkParts =
    typeof window === 'undefined'
      ? null
      : resolvePlayerLinkParts(window.location, {
          lanHost: lanHostFromBuild(),
          publicSiteUrl: publicOrigin,
          isProduction,
          forPhoneQr: true,
        });
  const joinLinkBroken =
    copyLinkParts?.status !== 'ok' || phoneLinkParts?.status !== 'ok';
  const joinUrl =
    copyLinkParts?.status === 'ok'
      ? playerJoinUrl(
          copyLinkParts.origin,
          copyLinkParts.pathname,
          joinCodeValue,
        )
      : '';
  const phoneJoinUrl =
    phoneLinkParts?.status === 'ok'
      ? playerJoinUrl(
          phoneLinkParts.origin,
          phoneLinkParts.pathname,
          joinCodeValue,
        )
      : '';

  const invitationUrl = phoneJoinUrl || joinUrl;

  const unreachableFromPhones =
    typeof window !== 'undefined' &&
    isLocalHostname(window.location.hostname) &&
    !lanHostFromBuild();

  useEffect(() => {
    if (joinLinkBroken && isProduction) {
      console.error(
        '[podyguard] VITE_PUBLIC_ORIGIN is missing or unsafe — refusing to emit a player QR. Set it to the canonical GitHub Pages URL.',
      );
    }
  }, [joinLinkBroken, isProduction]);

  const displayPath = `/display/event/${joinCodeValue}`;
  const displayHref = copyLinkParts?.status === 'ok'
    ? `${copyLinkParts.origin}${copyLinkParts.pathname.replace(/\/$/, '')}/#${displayPath}`
    : '';

  async function onCopyLink(url: string) {
    setLinkError(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      window.setTimeout(
        () => setCopied((current) => (current === url ? '' : current)),
        1500,
      );
    } catch {
      setLinkError(t('common.errors.clipboard'));
    }
  }

  async function onShareLink(url: string) {
    setLinkError(null);
    if (!navigator.share) {
      await onCopyLink(url);
      return;
    }
    try {
      await navigator.share({ title: event?.name, url });
    } catch (caught) {
      if (!(caught instanceof Error && caught.name === 'AbortError')) {
        setLinkError(t('host.shareFailed'));
      }
    }
  }

  const inProgressSessions = (limitedSnapshot?.limitedSessions ?? []).filter(limitedSessionInProgress);
  const limitedPhaseCounts = new Map<string, number>();
  for (const session of inProgressSessions) {
    const phaseLabel = {
      FORMING: 'assigned',
      SEATING: 'seating',
      DRAFTING: 'drafting',
      DECKBUILDING: 'deckbuilding',
      ROUND_ACTIVE: 'in round',
      BETWEEN_ROUNDS: 'between rounds',
      COMPLETED: 'finished',
      CANCELLED: 'cancelled',
    }[session.status];
    const count = session.participants.filter((person) => person.status !== 'DROPPED').length;
    limitedPhaseCounts.set(phaseLabel, (limitedPhaseCounts.get(phaseLabel) ?? 0) + count);
  }

  function removeButton(row: PublicParticipant) {
    if (inProgressSessions.some((session) => session.participants.some(
      (person) => person.participantId === row.id && person.status !== 'DROPPED',
    ))) return null;
    const armed = removeArmed === row.id;
    return (
      <Button
        variant={armed ? 'danger' : 'ghost'}
        size="sm"
        aria-label={t('host.removePlayer', { name: row.displayName })}
        onClick={() => void onRemovePlayer(row)}
        onBlur={() =>
          setRemoveArmed((current) => (current === row.id ? null : current))
        }
      >
        {armed ? t('host.removeConfirm') : t('host.remove')}
      </Button>
    );
  }

  const counts = countByStatus(participants);
  const tableInventory = tables.some(table => table.area)
    ? t('tablePlan.inventory', { tables: new Set(tables.map(table => table.area ? `physical-${table.area.tableNumber}` : table.id)).size,
      spaces: tables.filter(table => !table.area || table.area.seats > 0).length })
    : t('host.total', { count: tables.length });
  const queue = queueByWait(participants);
  const readyTables = tables.filter((table) => table.podStatus === 'formed');
  const typicalGameSeconds =
    limitedSnapshot?.gameDurationHint?.typicalSeconds ??
    (event ? defaultGameDurationSeconds(event.gameMode) : 0);
  const likelyFreeSoonCount = tables.filter((table) =>
    tableAvailabilityHint({
      podStatus: table.podStatus,
      playingStartedAt: table.playingStartedAt,
      typicalSeconds: typicalGameSeconds,
    })?.likelyFreeSoon,
  ).length;
  const showLobbySections =
    !event?.tournament || event.tournament.phase === 'registration';
  const isRoundsMode =
    event !== null && parseEventOperationMode(event.operationMode) === 'ROUNDS';
  const tournamentTableIds = new Set(
    event?.tournament?.rounds.flatMap((round) =>
      round.matches.flatMap((match) => (match.tableId ? [match.tableId] : [])),
    ) ?? [],
  );

  if (!event) {
    return (
      <>
        <ThemeToggleCorner />
        <header>
          <h1 className="font-display mb-2 text-3xl font-bold tracking-tight">
            {t('host.desk')}
          </h1>
          <p className="text-muted mb-8 font-mono text-sm tracking-[0.28em] uppercase">
            {code}
          </p>
        </header>

        <Panel title={t('host.locked')} aside={t('host.hostOnly')} onSubmit={onUnlock}>
          <Field
            label={t('home.hostPin')}
            value={hostPin}
            onChange={(change) => setHostPin(change.target.value)}
            inputMode="numeric"
            autoComplete="off"
            className="font-mono tracking-[0.3em]"
            required
          />
          <Button type="submit" size="lg" block disabled={busy || !serverReady}>
            {busy ? t('common.checking') : t('host.unlockHostDesk')}
          </Button>
        </Panel>

        {error ? <p className="text-danger text-sm">{error}</p> : null}

        <p className="text-muted/70 text-xs">
          <Link className="hover:text-ink" to="/">
            {t('common.home')}
          </Link>
        </p>
      </>
    );
  }

  const limitedDesk = eventHasLimitedQueues(event);
  const hideHostChrome = tab === 'play' && playTrackerActive;

  return (
    <>
      {!hideHostChrome && <>
        <ThemeToggleCorner feedbackContext={{ gameMode: event.gameMode }} />
        <HostOverviewBar event={event} tab={tab} view={view}
          onTab={openTab}
          onView={next => { setView(next); window.scrollTo({ top: 0 }); }}
          counts={counts} players={participants.length}
          limitedPhaseCounts={Array.from(limitedPhaseCounts, ([label, count]) => `${count} ${label}`)}
          freeTables={tables.filter(table => table.status === 'free' && (!table.area || table.area.seats > 0)).length}
          tables={tables.filter(table => !table.area || table.area.seats > 0).length}
          tableAreas={tables.some(table => table.area && table.area.parts > 1)}
          readyTables={readyTables.length} busy={busy} hasPlayerSeat={hasPlayerSeat}
          matching={!isRoundsMode && !event.tournament && !eventHasLimitedQueues(event)}
          startAll={!isRoundsMode && !eventHasLimitedQueues(event)}
          onPreview={() => void onPreviewMatch()} onMatch={() => void onMatch()}
          onStart={() => void onStartAllTables()} notice={matchNotice} error={error} />
      </>}
      {tab === 'desk' && preview && <MatchPreviewPanel preview={preview} busy={busy}
        onConfirm={() => void onMatch()} onClose={() => setPreview(null)} />}
      <div id="host-panel-desk" role="tabpanel" aria-labelledby="host-tab-desk"
        className={cx(tab === 'desk' ? 'contents' : 'hidden')}>
        <div id="host-panel-tables" role="tabpanel" aria-labelledby="host-view-tables"
          className={cx(view !== 'tables' ? 'hidden' : !limitedDesk &&
            'grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.65fr)]')}>
          <div className={cx('min-w-0', limitedDesk
            ? 'grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,0.42fr)]'
            : 'space-y-5')}>
            <Agreement agreement={event.pregameAgreement} />
            {event.tournament ? (
              <TournamentPanel
                event={event}
                participants={participants}
                busy={busy}
                onStart={() => void onStartTournament()}
                onWinner={(matchId, participantId, gameId) =>
                  void onTournamentWinner(matchId, participantId, gameId)
                }
                onBestOf={(matchId, bestOf) =>
                  void onTournamentBestOf(matchId, bestOf)
                }
              />
            ) : null}

            {hostToken && isRoundsMode ? (
              <RoundHostPanel
                joinCode={code}
                hostToken={hostToken}
                event={event}
                participants={participants}
                onEvent={setEvent}
                onError={setError}
              />
            ) : null}

            {shouldShowLimitedHostPanel(event, hostToken) && hostToken ? (
              <LimitedHostPanel
                joinCode={code}
                hostToken={hostToken}
                snapshot={{
                  event,
                  participants,
                  tables,
                  ...(limitedSnapshot?.limitedQueues
                    ? { limitedQueues: limitedSnapshot.limitedQueues }
                    : {}),
                  ...(limitedSnapshot?.limitedSessions
                    ? { limitedSessions: limitedSnapshot.limitedSessions }
                    : {}),
                }}
                onSnapshot={onSnapshot}
                onSession={(session) =>
                  setLimitedSnapshot((current) => ({
                    event,
                    participants,
                    tables,
                    ...(current?.limitedQueues ? { limitedQueues: current.limitedQueues } : {}),
                    limitedSessions: [
                      ...(current?.limitedSessions ?? []).filter((row) => row.id !== session.id),
                      session,
                    ],
                  }))
                }
                onError={setError}
              />
            ) : null}

            <Panel title={t('host.tablesTitle')} aside={tableInventory}>
              {tables.length === 0 ? (
                <p className="text-muted text-sm">{t('host.noTables')}</p>
              ) : (
                <>
                <ul className="grid grid-cols-2 gap-3">
                  {[...tables].sort((a, b) => Number(b.status === 'occupied') - Number(a.status === 'occupied')).map((table) => (
                    <li
                      key={table.id}
                      className={
                        table.status === 'occupied'
                          ? 'col-span-2 border-neon/30 bg-neon/5 rounded-xl border p-3 sm:col-span-1'
                          : 'rounded-xl border border-muted/20 bg-ink/[0.02] p-3'
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold">
                          {table.label}
                        </span>
                        <Badge tone={statusTone(table.podStatus ?? table.status)}>
                          {table.poolId
                            ? `${poolShortLabel(table.poolId)} · ${table.podStatus ?? table.status}`
                            : (table.podStatus ?? table.status)}
                        </Badge>
                        {table.trackerUsed !== undefined ? (
                          <Badge>
                            {table.trackerUsed
                              ? t('host.trackerUsed')
                              : t('host.noTracker')}
                          </Badge>
                        ) : null}
                      </div>
                      {table.seatedNames.length > 0 && <p className="text-muted my-3 text-xs">
                        {table.seatedNames.join(' · ')}
                      </p>}
                      {(() => {
                        const hint = tableAvailabilityHint({
                          podStatus: table.podStatus,
                          playingStartedAt: table.playingStartedAt,
                          typicalSeconds: typicalGameSeconds,
                        });
                        if (!hint?.likelyFreeSoon) {
                          return null;
                        }
                        return (
                          <p className="text-neon mb-3 text-xs">
                            {t('host.likelyFreeSoon', {
                              minutes: Math.max(
                                1,
                                Math.ceil(hint.estimatedRemainingSeconds / 60),
                              ),
                            })}
                          </p>
                        );
                      })()}
                      <div className="flex flex-wrap gap-2">
                        {table.podStatus === 'formed' ? (
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => void onStartTable(table)}
                          >
                            {t('host.startGame')}
                          </Button>
                        ) : null}
                        {table.podStatus === 'formed' || table.podStatus === 'playing' ? (
                          <>
                          {!tournamentTableIds.has(table.id) ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => void onFinishTable(table)}
                            >
                              {t('host.finishTable')}
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => void onCancelTable(table)}
                          >
                            {t('host.cancelPod')}
                          </Button>
                          </>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
                </>
              )}

              {event.tournament?.phase === 'in-progress' && !isRoundsMode && (
                <Button disabled={busy} onClick={() => void onMatch()}>{t('tournament.schedule')}</Button>
              )}
            </Panel>

          </div>
          <div className="min-w-0 space-y-5">
            {showLobbySections && !isRoundsMode && !eventHasLimitedQueues(event) ? (
            <Panel title={t('host.queue')} aside={t('host.ready', { count: counts.ready })}>
              {queue.length > 0 && likelyFreeSoonCount > 0 ? (
                <p className="text-neon mb-3 text-xs">
                  {t('host.likelyFreeSoonCount', { count: likelyFreeSoonCount })}
                </p>
              ) : null}
              {queue.length === 0 ? (
                <p className="text-muted text-sm">{t('host.nobodyWaiting')}</p>
              ) : (
                <ul className="max-h-80 overflow-y-auto divide-y divide-muted/20">
                  {queue.map((row) => (
                    <li
                      key={row.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate">{row.displayName}</span>
                        {row.isBot ? <Badge tone="dev">{t('common.bot')}</Badge> : null}
                        {row.flexCredits > 0 ? (
                          <Badge>{t('host.flex', { count: row.flexCredits })}</Badge>
                        ) : null}
                        {(row.challengePoints ?? 0) > 0 ? (
                          <Badge tone="live">
                            {t('host.challengePts', {
                              count: row.challengePoints ?? 0,
                            })}
                          </Badge>
                        ) : null}
                        {row.decks[0] ? (
                          <Badge>
                            {poolShortLabel(
                              row.decks.find((deck) => deck.preference === 'preferred')
                                ?.poolId ??
                                row.decks[0]?.poolId ??
                                'open',
                            )}
                          </Badge>
                        ) : null}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <WaitTime since={row.readyAt} />
                        {removeButton(row)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            ) : null}

          </div>
        </div>
        <div id="host-panel-players" role="tabpanel" aria-labelledby="host-view-players"
          className={cx(view === 'players' ? 'contents' : 'hidden')}>
          <HostPlayersPanel participants={participants} action={removeButton} />
        </div>
        <div id="host-panel-settings" role="tabpanel" aria-labelledby="host-view-settings"
          className={cx(view === 'settings' ? 'flex flex-col gap-5' : 'hidden')}>
          {!shouldShowConstructedHostMatching(event) ? (
            <Panel title={t('host.limitedPairing')} aside="1v1">
              <p className="text-muted mb-3 text-sm">
                Players join the lobby from the QR, tap Ready, then you assign them to a table. Seats are chosen on their phones.
              </p>
              <ul className="space-y-2">
                {event.limitedModeConfigs
                  ?.filter((config) => config.enabled)
                  .map((config) => {
                    const players =
                      config.preferredCohortSize ?? config.minCohortSize;
                    const pairing =
                      config.mode === 'PICK_TWO_DRAFT' && players === 4
                        ? 'diagonals first, then each remaining opponent'
                        : 'Swiss 1v1';
                    return (
                      <li
                        key={config.mode}
                        className="border-muted/20 rounded-xl border px-3 py-2 text-sm"
                      >
                        <span className="font-semibold">
                          {LIMITED_MODE_LABELS[config.mode]}
                        </span>
                        <span className="text-muted mt-1 block text-xs">
                          {players} players · {config.matchStructure} · {pairing}
                        </span>
                      </li>
                    );
                  })}
              </ul>
            </Panel>
          ) : (
          <Panel title={t('host.podSizes')} aside={t('host.matching')}>
            {event.gameMode === 'commander' ? (
              <>
                <p className="text-muted mb-3 text-sm">
                  {t('home.targetTableSize')}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[3, 4, 5].map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`rounded-xl border p-2 text-sm font-semibold transition ${
                        event.preferredPodSize === size
                          ? 'border-neon bg-neon/10 text-neon'
                          : 'border-muted/20 text-muted hover:border-muted/40'
                      }`}
                      onClick={() =>
                        void onToggleSetting({ preferredPodSize: size })
                      }
                    >
                      {size}
                    </button>
                  ))}
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <label className="border-muted/20 hover:border-muted/40 flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition">
                    <input
                      type="checkbox"
                      className="accent-neon mt-0.5"
                      checked={event.allowThreePods}
                      onChange={(change) =>
                        void onToggleSetting({
                          allowThreePods: change.target.checked,
                        })
                      }
                    />
                    <span>
                      <span className="text-ink font-medium">
                        {t('host.allowThreePods')}
                      </span>
                      <span className="text-muted mt-1 block text-xs">
                        {t('host.allowThreePodsHint')}
                      </span>
                    </span>
                  </label>
                  <label className="border-muted/20 hover:border-muted/40 flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition">
                    <input
                      type="checkbox"
                      className="accent-neon mt-0.5"
                      checked={event.allowFivePods}
                      onChange={(change) =>
                        void onToggleSetting({
                          allowFivePods: change.target.checked,
                        })
                      }
                    />
                    <span>
                      <span className="text-ink font-medium">
                        {t('host.allowFivePods')}
                      </span>
                      <span className="text-muted mt-1 block text-xs">
                        {t('host.allowFivePodsHint')}
                      </span>
                    </span>
                  </label>
                </div>
                <p className="text-muted mt-3 text-xs">
                  {commanderMatchHint(event, t)}
                </p>
              </>
            ) : event.gameMode === 'treachery' ? (
              <>
                <p className="text-muted mb-3 text-sm">
                  {t('host.treacheryTargetHint')}
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {TREACHERY_POD_SIZES.map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`rounded-xl border p-2 text-sm font-semibold transition ${
                        event.preferredPodSize === size
                          ? 'border-neon bg-neon/10 text-neon'
                          : 'border-muted/20 text-muted hover:border-muted/40'
                      }`}
                      onClick={() => void onToggleSetting({ preferredPodSize: size })}
                    >
                      {size}
                    </button>
                  ))}
                </div>
                <p className="text-muted mt-3 text-xs">
                  {event.preferredPodSize >= 5
                    ? t('host.matchingPrefers', { size: event.preferredPodSize })
                    : t('host.matchingPrefersFour')}
                </p>
              </>
            ) : event.gameMode === 'assassin' ? (
              <>
                <p className="text-muted mb-3 text-sm">
                  {t('host.assassinTargetHint')}
                </p>
                <div className="grid grid-cols-6 gap-2">
                  {ASSASSIN_POD_SIZES.map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`rounded-xl border p-2 text-sm font-semibold transition ${
                        event.preferredPodSize === size
                          ? 'border-neon bg-neon/10 text-neon'
                          : 'border-muted/20 text-muted hover:border-muted/40'
                      }`}
                      onClick={() =>
                        void onToggleSetting({ preferredPodSize: size })
                      }
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </>
            ) : event.gameMode === 'multiplayer' ? (
              <>
                <p className="text-muted mb-3 text-sm">
                  {t('host.multiplayerTargetHint')}
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {[3, 4, 5, 6].map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`rounded-xl border p-2 text-sm font-semibold transition ${
                        event.preferredPodSize === size
                          ? 'border-neon bg-neon/10 text-neon'
                          : 'border-muted/20 text-muted hover:border-muted/40'
                      }`}
                      onClick={() =>
                        void onToggleSetting({ preferredPodSize: size })
                      }
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </>
            ) : event.gameMode === 'duel' ||
              event.gameMode === 'duel-commander' ||
              event.gameMode === 'brawl' ? (
              <p className="text-muted text-sm">
                {event.gameMode === 'duel'
                  ? t('host.duelMatchmaking')
                  : event.gameMode === 'duel-commander'
                    ? t('host.duelCommanderMatchmaking')
                    : t('host.brawlMatchmaking')}
              </p>
            ) : event.gameMode === 'two-headed-giant' ? (
              <p className="text-muted text-sm">{t('host.twoHeadedMatchmaking')}</p>
            ) : event.gameMode === 'archenemy-commander' ? (
              <p className="text-muted text-sm">{t('host.archenemyMatchmaking')}</p>
            ) : event.gameMode === 'emperor' ? (
              <p className="text-muted text-sm">{t('host.emperorMatchmaking')}</p>
            ) : (
              <p className="text-muted text-sm">{t('host.starMatchmaking')}</p>
            )}
          </Panel>
          )}

          {event.playgroupId && !eventHasLimitedQueues(event) && (
            <Link to={`/playgroups/${event.playgroupId}`} className="inline-flex min-h-11 items-center self-start rounded-xl border border-muted/30 px-4 text-neon">
              {event.playgroupName ?? t('navigation.playgroups')}
            </Link>
          )}
          <Panel title={t('host.eventLength')} aside={t('host.joinCodeDies')}>
            <Field
              label={t('host.hoursFromStart')}
              hint={t('host.hoursFromStartHint')}
              type="number"
              inputMode="numeric"
              min={1}
              max={168}
              value={hoursDraft}
              onChange={(change) => setHoursDraft(change.target.value)}
              onBlur={() => {
                const hours = Number(hoursDraft);
                if (
                  Number.isInteger(hours) &&
                  hours >= 1 &&
                  hours <= 168 &&
                  hours !== event.lifetimeHours
                ) {
                  void onToggleSetting({ lifetimeHours: hours });
                } else {
                  setHoursDraft(String(event.lifetimeHours));
                }
              }}
            />
            {event.playgroupId ? (
              <label className="text-muted mt-3 flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  className="accent-neon"
                  checked={event.showReturningPlayerSuggestions !== false}
                  onChange={(e) =>
                    void onToggleSetting({
                      showReturningPlayerSuggestions: e.target.checked,
                    })
                  }
                />
                Show returning-player suggestions on join
              </label>
            ) : null}
          </Panel>

          {metrics ? <HostMetrics metrics={metrics} /> : null}

          {hostToken &&
          usesCommanderRules(event.gameMode, event.rulesFormat) &&
          !eventHasLimitedQueues(event) ? (
            <ChallengePackEditor
              joinCode={code}
              hostToken={hostToken}
              event={event}
              onEvent={setEvent}
              onError={setError}
            />
          ) : null}

          <Panel title={t('host.tablesTitle')} aside={tableInventory}>
            <ul className="grid gap-2 sm:grid-cols-2">
              {tables.map(table => <li key={table.id} className="flex items-center justify-between gap-3 rounded-xl border border-muted/20 p-3">
                <span className="min-w-0 text-sm font-semibold">{table.label}</span>
                <Badge tone={statusTone(table.status)}>{table.status}</Badge>
                <Button variant="outline" size="sm" disabled={busy || table.status === 'occupied'}
                  onClick={() => void onToggleTable(table)}>
                  {table.status === 'disabled' ? t('host.enable') : t('host.disable')}
                </Button>
              </li>)}
            </ul>
          </Panel>
          <Panel title={t('host.dangerZone')} aside={t('host.irreversible')}>
            <p className="text-muted mb-3 text-sm">{t('host.cancelEventHint')}</p>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void onCancelEvent()}
              onBlur={() => setCancelArmed(false)}
            >
              {busy
                ? t('common.working')
                : cancelArmed
                  ? t('host.cancelEventConfirm')
                  : t('host.cancelEvent')}
            </Button>
          </Panel>

          {import.meta.env.DEV && <Button variant="outline" disabled={busy} onClick={() => void onFillBots()}>{t('host.fillBots')}</Button>}
        </div>
      </div>

      <div
        role="tabpanel"
        id="host-panel-play"
        aria-labelledby={hideHostChrome ? undefined : 'host-tab-play'}
        aria-label={hideHostChrome ? t('host.playTab') : undefined}
        className={cx(tab === 'play' ? 'contents' : 'hidden')}
      >
        <JoinPage
          embeddedHost={{
            active: tab === 'play',
            onOpenDesk: openDesk,
            onTrackerActiveChange: onPlayTrackerActiveChange,
          }}
        />
      </div>

      <div
        role="tabpanel"
        id="host-panel-overview"
        aria-labelledby="host-tab-overview"
        className={cx(tab === 'overview' ? 'contents' : 'hidden')}
      >
        <Panel title={t('host.displayOnAnotherDevice')}>
          <p className="text-sm">{t('eventMonitor.instructions')}</p>
          <code className="my-3 inline-block rounded-xl border border-neon/35 bg-neon/10 px-4 py-2 text-2xl font-bold tracking-[0.2em] text-ink">{event.joinCode}</code>
          <div className="flex flex-wrap items-center gap-3">
            <Link className="text-neon hover:underline" to={displayPath} target="_blank" rel="noopener noreferrer">
              {t('host.openEventDisplay')}
            </Link>
            <Button variant="glass" size="sm" disabled={!displayHref} onClick={() => void onCopyLink(displayHref)}>
              {copied && copied === displayHref ? t('common.copied') : t('host.copyDisplayLink')}
            </Button>
            <Button variant="glass" size="sm" disabled={!displayHref} onClick={() => void onShareLink(displayHref)}>
              {t('host.shareDisplayLink')}
            </Button>
          </div>
          {tab === 'overview' && linkError ? <p role="alert" className="text-danger mt-2 text-sm">{linkError}</p> : null}
        </Panel>
        {tab === 'overview' ? (
          <EventDisplayContent snapshot={{ ...limitedSnapshot, event, participants, tables }} />
        ) : null}
        {hostToken ? (
          <details className="rounded-2xl border border-muted/25 px-4">
            <summary className="cursor-pointer py-3 text-sm font-semibold text-muted">
              {t('eventMonitor.manageDisplays')}
            </summary>
            <Link className="mb-3 inline-flex min-h-11 items-center text-neon underline" to={managedDisplayPairPath} target="_blank" rel="noopener noreferrer">
              {t('host.displaysPairLink')}
            </Link>
            <div className="pb-4">
              <HostDisplaysPanel joinCode={code} hostToken={hostToken} refreshKey={displayRefreshKey} />
            </div>
          </details>
        ) : null}
      </div>

      <div
        role="tabpanel"
        id="host-panel-join"
        aria-labelledby="host-tab-join"
        className={cx(tab === 'join' ? 'contents' : 'hidden')}
      >
        <Panel title={t('host.joinCodeTitle')} aside={t('host.share')}>
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            {phoneJoinUrl ? <JoinQr value={phoneJoinUrl} /> : null}
            <div className="min-w-0">
              <p className="font-display text-neon mb-3 text-4xl font-bold tracking-[0.2em] drop-shadow-[0_0_18px_var(--color-neon)]">
                {event.joinCode}
              </p>
              {joinLinkBroken ? (
                <p className="text-warning mb-4 text-xs">
                  {t('host.publicOriginMissing')}
                </p>
              ) : (
                <a href={joinUrl} className="text-muted hover:text-ink mb-4 block font-mono text-xs break-all underline">
                  {joinUrl}
                </a>
              )}
              {unreachableFromPhones ? (
                <p className="text-warning mb-4 text-xs">
                  {t('host.noLanAddress')}
                </p>
              ) : phoneJoinUrl && phoneJoinUrl !== joinUrl ? (
                <p className="text-muted mb-4 text-xs">
                  {t('host.qrUsesLan', { url: phoneJoinUrl })}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button variant="glass" size="sm" disabled={!invitationUrl} onClick={() => void onCopyLink(invitationUrl)}>
                  {copied && copied === invitationUrl ? t('common.copied') : t('host.copyPlayerLink')}
                </Button>
                <Button variant="glass" size="sm" disabled={!invitationUrl} onClick={() => void onShareLink(invitationUrl)}>
                  {t('host.sharePlayerLink')}
                </Button>
              </div>
              {tab === 'join' && linkError ? <p role="alert" className="text-danger mt-2 text-sm">{linkError}</p> : null}
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}

function commanderMatchHint(
  event: PublicEvent,
  t: (key: string, options?: Record<string, unknown>) => string,
): string {
  const sizes = new Set<number>([event.preferredPodSize]);
  if (event.allowThreePods) sizes.add(3);
  if (event.allowFivePods) sizes.add(5);
  if (event.preferredPodSize === 4 || sizes.size > 1) sizes.add(4);
  const sorted = [...sizes].sort((left, right) => left - right);
  if (sorted.length === 1) {
    return t('host.matchingForcedSize', { size: sorted[0] });
  }
  if (!event.allowThreePods && event.preferredPodSize >= 4) {
    return t('host.matchingWaitForFuller', {
      size: event.preferredPodSize,
      sizes: sorted.join('/'),
    });
  }
  return t('host.matchingPrefersFlexible', {
    size: event.preferredPodSize,
    sizes: sorted.join('/'),
  });
}
