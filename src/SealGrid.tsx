import { BUNGIE_ORIGIN } from './bungie/client';
import type { SealSummary } from './progress/sealProgress';
import { sealHref } from './useHashRoute';

export function SealGrid({ seals }: { seals: SealSummary[] }) {
  return (
    <ul className="seal-grid">
      {seals.map((seal) => (
        <li key={seal.hash}>
          <a className="seal-card" href={sealHref(seal.hash)}>
            {seal.icon && <img src={BUNGIE_ORIGIN + seal.icon} alt="" width={64} height={64} />}
            <h2>{seal.name}</h2>
            <p>
              {percent(seal.fractionComplete)} · {seal.completedTriumphs} of {seal.triumphsNeeded} Triumphs
            </p>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Rounded down, so 99.5% never reads as 100%. */
export const percent = (fraction: number) => `${Math.floor(fraction * 100)}%`;
