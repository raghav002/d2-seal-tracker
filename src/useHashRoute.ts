import { useEffect, useState } from 'react';

export type Route = { page: 'grid' } | { page: 'seal'; sealHash: number };

/**
 * Hash-based routing (#/seal/<hash>) so the phone's back button works and
 * GitHub Pages needs no server-side rewrites.
 */
export function useHashRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parseRoute(hash);
}

function parseRoute(hash: string): Route {
  const match = /^#\/seal\/(\d+)$/.exec(hash);
  return match ? { page: 'seal', sealHash: Number(match[1]) } : { page: 'grid' };
}

export const sealHref = (sealHash: number) => `#/seal/${sealHash}`;
export const gridHref = '#/';
