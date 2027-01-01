import { useCallback, useEffect, useMemo, useState } from 'react';
import { readConfig } from './config';
import { describeLoadError, type LoadErrorMessage } from './describeLoadError';
import { loadTrackerData, refreshProfile, type TrackerData } from './loadTrackerData';
import { buildSealDetail, buildSealGrid, checkProgressAvailability } from './progress/sealProgress';
import { SealDetailView } from './SealDetailView';
import { SealGrid } from './SealGrid';
import { ChecklistsView } from './ChecklistsView';
import { buildChecklistGroups } from './progress/checklists';
import checklistDestinationMap from './progress/checklistDestinations.json';
import { collectiblesHref, gridHref, useHashRoute } from './useHashRoute';
import { useHideCompleted } from './useHideCompleted';

interface LoadState {
  data?: TrackerData;
  /** What's being fetched right now, if anything. */
  busy?: 'initial' | 'refresh';
  error?: LoadErrorMessage;
}

export function App() {
  const config = readConfig();
  const route = useHashRoute();
  const [state, setState] = useState<LoadState>({ busy: 'initial' });
  const [hideCompleted, setHideCompleted] = useHideCompleted();

  const apiKey = 'apiKey' in config ? config.apiKey : undefined;
  const bungieName = 'bungieName' in config ? config.bungieName : undefined;

  useEffect(() => {
    if (!apiKey || !bungieName) return;
    let cancelled = false;
    loadTrackerData(apiKey, bungieName).then(
      (data) => !cancelled && setState({ data }),
      (err: unknown) => !cancelled && setState({ error: describeLoadError(err) }),
    );
    return () => {
      cancelled = true;
    };
  }, [apiKey, bungieName]);

  const refresh = useCallback(() => {
    if (!apiKey || !bungieName || state.busy) return;
    const previous = state.data;
    setState({ data: previous, busy: previous ? 'refresh' : 'initial' });
    // Without a first load to build on (it failed), retry the whole thing.
    (previous ? refreshProfile(apiKey, previous) : loadTrackerData(apiKey, bungieName)).then(
      (data) => setState({ data }),
      // Keep the last good data on screen, clearly marked as stale by the error.
      (err: unknown) => setState({ data: previous, error: describeLoadError(err) }),
    );
  }, [apiKey, bungieName, state]);

  const data = state.data;
  const availability = useMemo(() => (data ? checkProgressAvailability(data.progressInput) : undefined), [data]);
  const seals = useMemo(() => (data ? buildSealGrid(data.progressInput) : []), [data]);
  const checklistGroups = useMemo(
    () => (data ? buildChecklistGroups(data.progressInput, checklistDestinationMap.entries) : []),
    [data],
  );
  const detail = useMemo(
    () => (data && route.page === 'seal' ? buildSealDetail(data.progressInput, route.sealHash) : undefined),
    [data, route],
  );

  // Each screen starts at the top, like a page navigation.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.page, route.page === 'seal' ? route.sealHash : 0]);

  if ('problems' in config) {
    return (
      <main>
        <h1>D2 Seal Tracker</h1>
        <p>Configuration needs fixing (see .env.example, then restart the dev server):</p>
        <ul>
          {config.problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </main>
    );
  }

  return (
    <main>
      <header className="app-header">
        <h1>D2 Seal Tracker</h1>
        {(data || state.error) && (
          <div className="refresh">
            <button type="button" onClick={refresh} disabled={state.busy !== undefined}>
              {state.busy ? 'Refreshing…' : 'Refresh'}
            </button>
            <label className="hide-completed">
              <input type="checkbox" checked={hideCompleted} onChange={(e) => setHideCompleted(e.target.checked)} /> Hide
              completed
            </label>
            {data && (
              <span className="updated">
                {data.player.displayName} · updated {data.profileFetchedAt.toLocaleTimeString([], { timeStyle: 'short' })}
              </span>
            )}
          </div>
        )}
      </header>

      {state.busy === 'initial' && (
        <p role="status" className="loading">
          Loading your Seals… The first load downloads Bungie's Triumph data, so it can take a few seconds.
        </p>
      )}

      {state.error && (
        <div role="alert" className="error">
          <strong>{state.error.title}</strong>
          <p>{state.error.detail}</p>
          {data && <p>Showing your progress from the last successful update.</p>}
        </div>
      )}

      {availability && !availability.available && (
        <div role="alert" className="error">
          <strong>Your Triumph progress isn't available</strong>
          <p>
            Bungie didn't return your {availability.missing.join(' or ')}. Progress is hidden rather than shown as zero.
            This can happen during Bungie maintenance or if profile sharing is restricted; try refreshing later.
          </p>
        </div>
      )}

      {data && availability?.available && (
        <>
          <nav className="tabs" aria-label="Pages">
            <a href={gridHref} aria-current={route.page !== 'collectibles' ? 'page' : undefined}>
              Seals
            </a>
            <a href={collectiblesHref} aria-current={route.page === 'collectibles' ? 'page' : undefined}>
              Collectibles
            </a>
          </nav>
          {route.page === 'grid' && <SealGrid seals={seals} hideCompleted={hideCompleted} />}
          {route.page === 'seal' && <SealDetailView detail={detail} hideCompleted={hideCompleted} />}
          {route.page === 'collectibles' && <ChecklistsView groups={checklistGroups} hideCompleted={hideCompleted} />}
        </>
      )}
    </main>
  );
}
