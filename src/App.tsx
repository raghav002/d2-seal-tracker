import { useEffect, useState } from 'react';
import { BUNGIE_ORIGIN } from './bungie/client';
import { readConfig } from './config';
import { loadSealGrid, type SealGridData } from './loadSealGrid';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: SealGridData };

export function App() {
  const config = readConfig();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const apiKey = 'apiKey' in config ? config.apiKey : undefined;
  const bungieName = 'bungieName' in config ? config.bungieName : undefined;

  useEffect(() => {
    if (!apiKey || !bungieName) return;
    let cancelled = false;
    loadSealGrid(apiKey, bungieName).then(
      (data) => !cancelled && setState({ status: 'ready', data }),
      (err: unknown) =>
        !cancelled && setState({ status: 'error', message: err instanceof Error ? err.message : String(err) }),
    );
    return () => {
      cancelled = true;
    };
  }, [apiKey, bungieName]);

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
      {state.status === 'ready' && (
        <>
          <p>{state.data.playerName}</p>
          <ul className="seal-grid">
            {state.data.seals.map((seal) => (
              <li key={seal.hash} className="seal-card">
                {seal.icon && <img src={BUNGIE_ORIGIN + seal.icon} alt="" width={64} height={64} />}
                <h2>{seal.name}</h2>
                <p>
                  {Math.floor(seal.fractionComplete * 100)}% · {seal.completedTriumphs}/{seal.totalTriumphs} Triumphs
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
