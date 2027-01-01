import { BUNGIE_ORIGIN } from './bungie/client';
import type {
  CollectibleView,
  ObjectiveView,
  SealDetail,
  TriumphBreakdown,
  TriumphView,
} from './progress/sealProgress';
import { Checklist } from './ChecklistsView';
import { percent } from './SealGrid';
import { gridHref } from './useHashRoute';

export function SealDetailView({ detail, hideCompleted }: { detail: SealDetail | undefined; hideCompleted: boolean }) {
  if (!detail) {
    return (
      <>
        <a className="back-link" href={gridHref}>← All Seals</a>
        <p>That Seal isn't one you can still earn.</p>
      </>
    );
  }
  const { seal, triumphs } = detail;
  const shown = hideCompleted ? triumphs.filter((t) => !t.complete) : triumphs;
  return (
    <>
      <a className="back-link" href={gridHref}>← All Seals</a>
      <header className="seal-header">
        {seal.icon && <img src={BUNGIE_ORIGIN + seal.icon} alt="" width={64} height={64} />}
        <div>
          <h2>{seal.name}</h2>
          <p>
            {percent(seal.fractionComplete)} · {seal.completedTriumphs} of {seal.triumphsNeeded} Triumphs
            {seal.complete && ' · Title earned'}
          </p>
          {seal.triumphsNeeded < triumphs.length && (
            <p className="needed-note">
              The Title needs {seal.triumphsNeeded} of the {triumphs.length} Triumphs listed.
            </p>
          )}
        </div>
      </header>
      {hideCompleted && shown.length === 0 && (
        <p className="all-done">Every Triumph here is complete. Turn off "Hide completed" to see them.</p>
      )}
      <ul className="triumph-list">
        {shown.map((t) => (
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
        <Breakdown breakdown={triumph.breakdown} triumphComplete={triumph.complete} />
      </div>
    </li>
  );
}

function Breakdown({ breakdown, triumphComplete }: { breakdown: TriumphBreakdown; triumphComplete: boolean }) {
  switch (breakdown.kind) {
    case 'objectives':
      return (
        <ul className="objective-list">
          {breakdown.objectives.map((o) => (
            <li key={o.hash} data-complete={o.complete}>
              <span aria-hidden>{o.complete ? '✓' : '○'}</span> {o.label}
              {o.completionValue > 1 && <Progress objective={o} />}
            </li>
          ))}
        </ul>
      );
    case 'counter':
      return <Progress objective={breakdown.counter} showLabel />;
    case 'collectibles':
      return <CollectibleSet set={breakdown} triumphComplete={triumphComplete} />;
    case 'checklist':
      return <Checklist checklist={breakdown.checklist} compact />;
  }
}

function CollectibleSet({
  set,
  triumphComplete,
}: {
  set: Extract<TriumphBreakdown, { kind: 'collectibles' }>;
  triumphComplete: boolean;
}) {
  const missing = set.collectibles.filter((c) => !c.acquired);
  const have = set.collectibles.filter((c) => c.acquired);
  return (
    <div className="collectible-set">
      <p className="collectible-summary">
        {set.className} set: {set.acquired} / {set.total} collected
        {!triumphComplete && missing.length > 0 && ` · ${missing.length} to go`}
      </p>
      {missing.length > 0 && (
        <ul className="collectible-list">
          {missing.map((c) => (
            <CollectibleRow key={c.hash} collectible={c} />
          ))}
        </ul>
      )}
      {have.length > 0 && (
        <details>
          <summary>{have.length} collected</summary>
          <ul className="collectible-list">
            {have.map((c) => (
              <CollectibleRow key={c.hash} collectible={c} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function CollectibleRow({ collectible }: { collectible: CollectibleView }) {
  return (
    <li className="collectible" data-acquired={collectible.acquired}>
      {collectible.icon && <img src={BUNGIE_ORIGIN + collectible.icon} alt="" width={32} height={32} loading="lazy" />}
      <div>
        <span>
          <span aria-hidden>{collectible.acquired ? '✓' : '○'}</span> {collectible.name}
        </span>
        {!collectible.acquired && collectible.rewardedBy && (
          <small className="collectible-reward">Reward from the “{collectible.rewardedBy.name}” Triumph</small>
        )}
        {!collectible.acquired && collectible.source && <small className="collectible-source">{collectible.source}</small>}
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
