import type { ChecklistView, DestinationGroup } from './progress/checklists';
import { useOpenDestinations } from './useOpenDestinations';

export function ChecklistsView({ groups, hideCompleted }: { groups: DestinationGroup[]; hideCompleted: boolean }) {
  const [openDestinations, setDestinationOpen] = useOpenDestinations();
  const shown = hideCompleted
    ? groups
        .filter((g) => !g.complete)
        .map((g) => ({ ...g, checklists: g.checklists.filter((c) => !c.complete) }))
    : groups;
  return (
    <>
      <p className="page-intro">
        Bungie's checklists by destination, ticked off from your profile. Tap a destination to open it. Items are numbered the way Bungie numbers them;
        some names say where they are, most don't.
      </p>
      {shown.length === 0 && groups.length > 0 && (
        <p className="all-done">Every checklist is complete. Turn off "Hide completed" to see them.</p>
      )}
      {shown.map((group) => (
        <details
          key={group.destination}
          className="destination"
          open={openDestinations.has(group.destination)}
          onToggle={(e) => setDestinationOpen(group.destination, e.currentTarget.open)}
          data-complete={group.complete}
        >
          <summary>
            <h2>{group.destination}</h2>
            <span className="destination-count">
              {group.complete ? 'All found' : `${group.found} / ${group.total}`}
            </span>
            <span className="card-bar" aria-hidden>
              <span style={{ width: `${Math.floor((group.found / group.total) * 100)}%` }} />
            </span>
          </summary>
          <ul className="checklist-list">
            {group.checklists.map((c) => (
              <li key={c.hash} className="checklist" data-complete={c.complete}>
                <Checklist checklist={c} />
              </li>
            ))}
          </ul>
        </details>
      ))}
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
          <h3>{name}</h3>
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
