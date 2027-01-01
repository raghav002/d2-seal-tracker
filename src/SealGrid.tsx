import { BUNGIE_ORIGIN } from './bungie/client';
import type { SealSummary } from './progress/sealProgress';
import { sealHref } from './useHashRoute';

export function SealGrid({ seals, hideCompleted }: { seals: SealSummary[]; hideCompleted: boolean }) {
  const shown = hideCompleted ? seals.filter((s) => !s.complete) : seals;
  if (shown.length === 0 && seals.length > 0) {
    return <p className="all-done">Every Title here is earned. Turn off "Hide completed" to see them.</p>;
  }
  return (
    <ul className="seal-grid">
      {shown.map((seal) => (
        <li key={seal.hash}>
          <a className="seal-card" href={sealHref(seal.hash)} data-complete={seal.complete}>
            {seal.icon && <img src={BUNGIE_ORIGIN + seal.icon} alt="" width={64} height={64} />}
            <h2>{seal.name}</h2>
            <div className="card-bar" aria-hidden>
              <span style={{ width: percent(seal.fractionComplete) }} />
            </div>
            <p className="card-status">
              {seal.complete ? 'Title earned' : percent(seal.fractionComplete)}
            </p>
            <p className="card-count">
              {seal.completedTriumphs} of {seal.triumphsNeeded} Triumphs
            </p>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Rounded down, so 99.5% never reads as 100%. */
export const percent = (fraction: number) => `${Math.floor(fraction * 100)}%`;
