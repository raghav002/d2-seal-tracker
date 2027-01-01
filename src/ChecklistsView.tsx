import type { ChecklistView } from './progress/checklists';

export function ChecklistsView({ checklists, hideCompleted }: { checklists: ChecklistView[]; hideCompleted: boolean }) {
  const shown = hideCompleted ? checklists.filter((c) => !c.complete) : checklists;
  return (
    <>
      <p className="page-intro">
        Bungie's checklists, ticked off from your profile. Items are numbered the way Bungie numbers them; Bungie doesn't
        say where each one is.
      </p>
      {shown.length === 0 && checklists.length > 0 && (
        <p className="all-done">Every checklist is complete. Turn off "Hide completed" to see them.</p>
      )}
      <ul className="checklist-list">
        {shown.map((c) => (
          <li key={c.hash} className="checklist" data-complete={c.complete}>
            <Checklist checklist={c} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** A checklist's header and its entries, as a grid of found / not-found chips. Also used inside Triumphs. */
export function Checklist({ checklist, compact = false }: { checklist: ChecklistView; compact?: boolean }) {
  const { name, description, found, total, entries, character } = checklist;
  return (
    <>
      <div className="checklist-head">
        {compact ? (
          <p className="collectible-summary">
            {name}: {found} / {total} found
          </p>
        ) : (
          <h2>{name}</h2>
        )}
        {character && (
          <span className="character-label" title="Per-character checklist: showing your character with the most found">
            {character.className}
          </span>
        )}
        {!compact && (
          <span className="checklist-count">
            {found} / {total}
          </span>
        )}
      </div>
      {!compact && description && <p className="checklist-description">{description}</p>}
      {!compact && (
        <div className="card-bar" aria-hidden>
          <span style={{ width: `${Math.floor((found / total) * 100)}%` }} />
        </div>
      )}
      <ul className="checklist-entries">
        {entries.map((e) => (
          <li key={e.hash} data-found={e.found}>
            <span aria-hidden>{e.found ? '✓' : '○'}</span> {e.name}
          </li>
        ))}
      </ul>
    </>
  );
}
