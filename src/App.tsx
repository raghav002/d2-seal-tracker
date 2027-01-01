import { useEffect, useMemo, useState } from 'react';
import { readConfig } from './config';
import { loadTrackerData, type TrackerData } from './loadTrackerData';
import { buildSealDetail, buildSealGrid } from './progress/sealProgress';
import { SealDetailView } from './SealDetailView';
import { SealGrid } from './SealGrid';
import { useHashRoute } from './useHashRoute';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: TrackerData };

export function App() {
  const config = readConfig();
  const route = useHashRoute();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const apiKey = 'apiKey' in config ? config.apiKey : undefined;
  const bungieName = 'bungieName' in config ? config.bungieName : undefined;

  useEffect(() => {
    if (!apiKey || !bungieName) return;
    let cancelled = false;
    loadTrackerData(apiKey, bungieName).then(
      (data) => !cancelled && setState({ status: 'ready', data }),
      (err: unknown) =>
        !cancelled && setState({ status: 'error', message: err instanceof Error ? err.message : String(err) }),
    );
    return () => {
      cancelled = true;
    };
  }, [apiKey, bungieName]);

  const data = state.status === 'ready' ? state.data : undefined;
  const seals = useMemo(() => (data ? buildSealGrid(data.progressInput) : []), [data]);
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
      <h1>D2 Seal Tracker</h1>
      {state.status === 'loading' && <p>Loading…</p>}
      {state.status === 'error' && <p role="alert">Couldn't load your Seals: {state.message}</p>}
      {data && (
        <>
          <p>{data.playerName}</p>
          {route.page === 'grid' ? <SealGrid seals={seals} /> : <SealDetailView detail={detail} />}
        </>
      )}
    </main>
  );
}
