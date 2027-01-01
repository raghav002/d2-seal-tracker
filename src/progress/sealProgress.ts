import {
  RecordState,
  type ObjectiveProgress,
  type ObjectiveTable,
  type PresentationNodeTable,
  type RecordComponent,
  type RecordComponentMap,
  type RecordDefinition,
  type RecordTable,
} from '../bungie/types';

export interface SealProgressInput {
  /** From Bungie's global settings: the root node whose children are the Seals that can still be earned. */
  activeSealsRootNodeHash: number;
  presentationNodes: PresentationNodeTable;
  /** Profile-scoped record states. */
  profileRecords: RecordComponentMap | undefined;
  /** Per-character record states, keyed by character id. */
  characterRecords: Record<string, { records: RecordComponentMap }> | undefined;
  /** Each character's class (0 Titan, 1 Hunter, 2 Warlock), keyed by character id. */
  characters?: Record<string, { classType: number }>;
}

const CLASS_NAMES = ['Titan', 'Hunter', 'Warlock'];

export interface SealSummary {
  hash: number;
  name: string;
  description: string;
  icon: string | undefined;
  /** Triumphs done that count toward the Title. */
  completedTriumphs: number;
  /**
   * Triumphs the Title needs. Often fewer than the Seal lists: Invisible Triumphs don't count,
   * and some Seals let you pick (e.g. any 12 of Monument of Triumph's 17).
   */
  triumphsNeeded: number;
  /** 0–1 progress toward the Title. */
  fractionComplete: number;
  /** The Title is earned. */
  complete: boolean;
}

/**
 * Every Seal the player can still earn, with its completion, sorted closest-to-done first.
 *
 * A Seal is any child of the active Seals root. Bungie types a few real Seals
 * (e.g. Undertaker, The Pantheon) as category nodes, so node type is not a usable filter.
 * Retired Seals live under a separate legacy root and are never reached.
 */
export function buildSealGrid(input: SealProgressInput): SealSummary[] {
  const root = input.presentationNodes[input.activeSealsRootNodeHash];
  if (!root) return [];

  const seals = root.children.presentationNodes
    .map(({ presentationNodeHash }) => input.presentationNodes[presentationNodeHash])
    .filter((node) => node !== undefined)
    .map((node): SealSummary => {
      const { completedTriumphs, triumphsNeeded, complete } = sealCompletion(node, input);
      return {
        hash: node.hash,
        name: node.displayProperties.name,
        description: node.displayProperties.description,
        icon: node.displayProperties.hasIcon ? node.displayProperties.icon : undefined,
        completedTriumphs,
        triumphsNeeded,
        fractionComplete: complete ? 1 : triumphsNeeded === 0 ? 0 : completedTriumphs / triumphsNeeded,
        complete,
      };
    });

  // Earned Titles go last; the rest closest-to-done first. Stable: ties keep Bungie's order.
  return seals.sort((a, b) => Number(a.complete) - Number(b.complete) || b.fractionComplete - a.fractionComplete);
}

/**
 * Progress toward a Seal's Title. The Title record (the Seal's completionRecordHash) carries
 * Bungie's own count: one objective of Triumphs done out of Triumphs needed. Without that
 * record's state, fall back to counting the Seal's Triumphs.
 */
function sealCompletion(
  node: PresentationNodeTable[string],
  input: SealProgressInput,
): { completedTriumphs: number; triumphsNeeded: number; complete: boolean } {
  const title = node.completionRecordHash
    ? pickRecordComponent(node.completionRecordHash, input).component
    : undefined;
  const counter = title?.objectives?.[0];
  if (title && counter && counter.completionValue > 0) {
    const completedTriumphs = Math.min(counter.progress ?? 0, counter.completionValue);
    return {
      completedTriumphs,
      triumphsNeeded: counter.completionValue,
      complete: isComplete(title) || completedTriumphs >= counter.completionValue,
    };
  }
  const triumphHashes = node.children.records.map((r) => r.recordHash);
  const completedTriumphs = triumphHashes.filter((hash) => isTriumphComplete(hash, input)).length;
  return {
    completedTriumphs,
    triumphsNeeded: triumphHashes.length,
    complete: triumphHashes.length > 0 && completedTriumphs === triumphHashes.length,
  };
}

export type ProgressAvailability =
  | { available: true }
  | { available: false; missing: ('profile Triumph records' | 'character Triumph records')[] };

/**
 * Whether the profile actually returned the progress data the tracker needs.
 * Check this before building views: missing data must read as "unavailable", never as zero progress.
 * Bungie's own privacy flag isn't a usable signal: records come back marked Private with full data.
 */
export function checkProgressAvailability(input: SealProgressInput): ProgressAvailability {
  const missing: ('profile Triumph records' | 'character Triumph records')[] = [];
  if (input.profileRecords === undefined) missing.push('profile Triumph records');
  if (input.characterRecords === undefined) missing.push('character Triumph records');
  return missing.length ? { available: false, missing } : { available: true };
}

export interface SealDetailInput extends SealProgressInput {
  records: RecordTable;
  objectives: ObjectiveTable;
}

export interface ObjectiveView {
  hash: number;
  label: string;
  /** Capped at completionValue: Bungie can report overshoot (e.g. 2 of 1). */
  progress: number;
  completionValue: number;
  complete: boolean;
}

/** How far a Triumph can be broken down: named Objectives, or a single counter. */
export type TriumphBreakdown =
  | { kind: 'objectives'; objectives: ObjectiveView[] }
  | { kind: 'counter'; counter: ObjectiveView };

export interface TriumphView {
  hash: number;
  name: string;
  description: string;
  icon: string | undefined;
  complete: boolean;
  breakdown: TriumphBreakdown;
  /**
   * The game hides this Triumph behind a vague hint until discovered. The app still shows its
   * real name and description, which come straight from the definition; this marks it as secret.
   */
  secret: boolean;
  /**
   * Bungie marks this Triumph Invisible: the game hides it entirely, typically a past season's
   * or event's Triumph. It doesn't count toward the Title.
   */
  unavailable: boolean;
  /** For per-character Triumphs: the character whose progress is shown (the one furthest along). */
  character?: { characterId: string; className: string };
}

export interface SealDetail {
  seal: SealSummary;
  triumphs: TriumphView[];
}

/** One Seal's Triumphs, broken down as far as the API allows, incomplete first. */
export function buildSealDetail(input: SealDetailInput, sealHash: number): SealDetail | undefined {
  const seal = buildSealGrid(input).find((s) => s.hash === sealHash);
  const node = input.presentationNodes[sealHash];
  if (!seal || !node) return undefined;

  const triumphs = node.children.records
    .map(({ recordHash }) => input.records[recordHash])
    .filter((def) => def !== undefined)
    .map((def) => buildTriumph(def, input));

  // Stable sort: incomplete first, otherwise Bungie's order.
  triumphs.sort((a, b) => Number(a.complete) - Number(b.complete));
  return { seal, triumphs };
}

function buildTriumph(def: RecordDefinition, input: SealDetailInput): TriumphView {
  const { component, characterId } = pickRecordComponent(def.hash, input);
  const complete = isComplete(component);
  const classType = characterId ? input.characters?.[characterId]?.classType : undefined;
  return {
    hash: def.hash,
    name: def.displayProperties.name,
    description: def.displayProperties.description,
    icon: def.displayProperties.hasIcon ? def.displayProperties.icon : undefined,
    complete,
    secret: component !== undefined && (component.state & RecordState.Obscured) !== 0,
    unavailable: component !== undefined && (component.state & RecordState.Invisible) !== 0,
    breakdown: buildBreakdown(def, component, complete, input.objectives),
    ...(characterId && {
      character: { characterId, className: (classType !== undefined && CLASS_NAMES[classType]) || 'Character' },
    }),
  };
}

function buildBreakdown(
  def: RecordDefinition,
  component: RecordComponent | undefined,
  complete: boolean,
  objectiveDefs: ObjectiveTable,
): TriumphBreakdown {
  const objectiveHashes = def.objectiveHashes ?? [];
  const view = (hash: number, progressList: ObjectiveProgress[] | undefined): ObjectiveView => {
    const live = progressList?.find((o) => o.objectiveHash === hash);
    const objectiveDef = objectiveDefs[hash];
    const completionValue = live?.completionValue ?? objectiveDef?.completionValue ?? 1;
    return {
      hash,
      label: objectiveDef?.progressDescription || def.displayProperties.name,
      progress: Math.min(live?.progress ?? 0, completionValue),
      completionValue,
      complete: live?.complete ?? false,
    };
  };

  if (objectiveHashes.length > 1) {
    return { kind: 'objectives', objectives: objectiveHashes.map((h) => view(h, component?.objectives)) };
  }
  if (objectiveHashes.length === 1) {
    return { kind: 'counter', counter: view(objectiveHashes[0], component?.objectives) };
  }

  // Tiered Triumphs count one thing in stages; the final stage is the full target.
  const intervals = def.intervalInfo?.intervalObjectives ?? [];
  if (intervals.length > 0) {
    const finalStage = intervals[intervals.length - 1].intervalObjectiveHash;
    return { kind: 'counter', counter: view(finalStage, component?.intervalObjectives) };
  }

  // No objectives at all: all we know is whether it's done.
  const counter = { hash: def.hash, label: def.displayProperties.name, completionValue: 1 };
  return { kind: 'counter', counter: { ...counter, progress: complete ? 1 : 0, complete } };
}

/**
 * The record state to show for a Triumph: the profile-wide one, or for per-character Triumphs
 * the single character furthest along (a completed one first). Characters aren't merged:
 * the Title needs one character to finish, so progress split across characters doesn't count.
 */
function pickRecordComponent(
  recordHash: number,
  input: SealProgressInput,
): { component: RecordComponent | undefined; characterId?: string } {
  const profile = input.profileRecords?.[recordHash];
  if (profile) return { component: profile };
  let best: { component: RecordComponent; characterId: string; score: number } | undefined;
  for (const [characterId, { records }] of Object.entries(input.characterRecords ?? {})) {
    const component = records[recordHash];
    if (!component) continue;
    const score = isComplete(component) ? Infinity : progressScore(component);
    // Strictly greater keeps the first character on ties.
    if (!best || score > best.score) best = { component, characterId, score };
  }
  return best ? { component: best.component, characterId: best.characterId } : { component: undefined };
}

/** 0–1: how far through a Triumph a record state is, for comparing characters. */
function progressScore(component: RecordComponent): number {
  const stages = component.intervalObjectives ?? [];
  const objectives = stages.length > 0 ? [stages[stages.length - 1]] : (component.objectives ?? []);
  if (objectives.length === 0) return 0;
  const share = (o: ObjectiveProgress) =>
    o.completionValue > 0 ? Math.min(o.progress ?? 0, o.completionValue) / o.completionValue : Number(o.complete);
  return objectives.reduce((sum, o) => sum + share(o), 0) / objectives.length;
}

function isComplete(component: RecordComponent | undefined): boolean {
  if (component === undefined) return false;
  // Bungie leaves ObjectiveNotCompleted set on tiered Triumphs even once every stage is done
  // (e.g. state 71 with all stages redeemed), so trust the final stage instead.
  const stages = component.intervalObjectives ?? [];
  if (stages.length > 0) return stages[stages.length - 1].complete;
  return (component.state & RecordState.ObjectiveNotCompleted) === 0;
}

/** A Triumph is complete once its objectives are done, at profile level or on any character. */
function isTriumphComplete(recordHash: number, input: SealProgressInput): boolean {
  return isComplete(pickRecordComponent(recordHash, input).component);
}
