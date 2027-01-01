import type { ChecklistDefinition, ChecklistStateMap, ChecklistTable } from '../bungie/types';

export interface ChecklistInput {
  checklists?: ChecklistTable;
  /** Profile-wide checklist state (profile progression component). */
  profileChecklists?: ChecklistStateMap;
  /** Per-character checklist state (character progressions component), keyed by character id. */
  characterChecklists?: Record<string, ChecklistStateMap>;
  /** Each character's class (0 Titan, 1 Hunter, 2 Warlock), keyed by character id. */
  characters?: Record<string, { classType: number }>;
}

export interface ChecklistEntryView {
  hash: number;
  /** Bungie gives only a name, e.g. "Rabbit #1". */
  name: string;
  found: boolean;
}

export interface ChecklistView {
  hash: number;
  name: string;
  description: string;
  found: number;
  total: number;
  complete: boolean;
  entries: ChecklistEntryView[];
  /** For per-character checklists: the character shown (the one with the most found). */
  character?: { characterId: string; className: string };
}

const CLASS_NAMES = ['Titan', 'Hunter', 'Warlock'];

export const className = (classType: number | undefined) =>
  (classType !== undefined && CLASS_NAMES[classType]) || 'Character';

/**
 * Every checklist with each entry found or not, unfinished first (closest to done first),
 * finished last. Checklists the profile returned no state for are left out.
 */
export function buildChecklists(input: ChecklistInput): ChecklistView[] {
  const views = Object.values(input.checklists ?? {})
    .filter((def) => !def.redacted && def.entries.length > 0)
    .map((def) => buildChecklist(def, input))
    .filter((view) => view !== undefined);
  // Stable: ties keep Bungie's order.
  return views.sort(
    (a, b) => Number(a.complete) - Number(b.complete) || b.found / b.total - a.found / a.total,
  );
}

/**
 * One checklist's state: profile-wide, or for per-character checklists the single character
 * with the most found (first character on ties). Undefined when no state was returned for it.
 */
export function buildChecklist(def: ChecklistDefinition, input: ChecklistInput): ChecklistView | undefined {
  let state = input.profileChecklists?.[def.hash];
  let characterId: string | undefined;
  if (!state) {
    let bestFound = -1;
    for (const [id, checklists] of Object.entries(input.characterChecklists ?? {})) {
      const candidate = checklists[def.hash];
      if (!candidate) continue;
      const found = Object.values(candidate).filter(Boolean).length;
      if (found > bestFound) [state, characterId, bestFound] = [candidate, id, found];
    }
  }
  if (!state) return undefined;

  const entries = def.entries.map((e) => ({ hash: e.hash, name: e.displayProperties.name, found: state[e.hash] === true }));
  const found = entries.filter((e) => e.found).length;
  return {
    hash: def.hash,
    name: def.displayProperties.name,
    description: def.displayProperties.description,
    found,
    total: entries.length,
    complete: found === entries.length,
    entries,
    ...(characterId && {
      character: { characterId, className: className(input.characters?.[characterId]?.classType) },
    }),
  };
}

/** Whether the profile returned checklist state at all: missing must read as unavailable, not zero. */
export function checklistsAvailable(input: ChecklistInput): boolean {
  return input.profileChecklists !== undefined;
}
