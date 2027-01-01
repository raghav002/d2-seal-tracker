import { BUNGIE_ORIGIN } from './bungie/client';
import type { ObjectiveView, SealDetail, TriumphView } from './progress/sealProgress';
import { percent } from './SealGrid';
import { gridHref } from './useHashRoute';

export function SealDetailView({ detail }: { detail: SealDetail | undefined }) {
  if (!detail) {
    return (
      <>
        <a href={gridHref}>← All Seals</a>
        <p>That Seal isn't one you can still earn.</p>
      </>
    );
  }
  const { seal, triumphs } = detail;
  return (
    <>
      <a href={gridHref}>← All Seals</a>
      <header className="seal-header">
        {seal.icon && <img src={BUNGIE_ORIGIN + seal.icon} alt="" width={64} height={64} />}
        <div>
          <h2>{seal.name}</h2>
          <p>
            {percent(seal.fractionComplete)} · {seal.completedTriumphs}/{seal.totalTriumphs} Triumphs
          </p>
        </div>
      </header>
      <ul className="triumph-list">
        {triumphs.map((t) => (
          <Triumph key={t.hash} triumph={t} />
        ))}
      </ul>
    </>
  );
}

function Triumph({ triumph }: { triumph: TriumphView }) {
  return (
    <li className="triumph" data-complete={triumph.complete}>
      {triumph.icon && <img src={BUNGIE_ORIGIN + triumph.icon} alt="" width={48} height={48} />}
      <div className="triumph-body">
        <h3>
          {triumph.name} {triumph.complete && <span className="done-label">Complete</span>}
          {triumph.secret && (
            <span className="secret-label" title="Hidden in-game until discovered">
              Secret
            </span>
          )}
          {triumph.character && (
            <span className="character-label" title="Per-character Triumph: showing your character furthest along">
              {triumph.character.className}
            </span>
          )}
        </h3>
        <p className="triumph-description">{triumph.description}</p>
        {triumph.breakdown.kind === 'objectives' ? (
          <ul className="objective-list">
            {triumph.breakdown.objectives.map((o) => (
              <li key={o.hash} data-complete={o.complete}>
                <span aria-hidden>{o.complete ? '✓' : '○'}</span> {o.label}
                {o.completionValue > 1 && <Progress objective={o} />}
              </li>
            ))}
          </ul>
        ) : (
          <Progress objective={triumph.breakdown.counter} showLabel />
        )}
      </div>
    </li>
  );
}

function Progress({ objective, showLabel = false }: { objective: ObjectiveView; showLabel?: boolean }) {
  const { label, progress, completionValue } = objective;
  return (
    <div className="progress">
      <progress value={progress} max={completionValue} aria-label={label} />
      <span>
        {showLabel && `${label}: `}
        {progress.toLocaleString()} / {completionValue.toLocaleString()}
      </span>
    </div>
  );
}
