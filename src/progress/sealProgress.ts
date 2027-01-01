import { buildChecklist, className, type ChecklistView } from './checklists';
import {
  type ChecklistStateMap,
  type ChecklistTable,
  CollectibleState,
  type CollectibleComponentMap,
  type CollectibleTable,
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
  /** Collector Triumph hash -> the Collections Badge that breaks it down (the committed mapping). */
  collectorBadges?: Record<string, number>;
  /** Profile-scoped Collectible states. */
  profileCollectibles?: CollectibleComponentMap;
  /** Per-character Collectible states (e.g. armour), keyed by character id. */
  characterCollectibles?: Record<string, { collectibles: CollectibleComponentMap }>;
  /** Counter-only Triumph hash -> the checklist that itemises it (the committed mapping). */
  checklistTriumphs?: Record<string, number>;
  /** Profile-wide checklist state. */
  profileChecklists?: ChecklistStateMap;
  /** Per-character checklist state, keyed by character id. */
  characterChecklists?: Record<string, ChecklistStateMap>;
}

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
  const triumphHashes = node.children.records.map((r) => r.recordHash).filter((hash) => !isInvisible(hash, input));
  const completedTriumphs = triumphHashes.filter((hash) => isTriumphComplete(hash, input)).length;
  return {
    completedTriumphs,
    triumphsNeeded: triumphHashes.length,
    complete: triumphHashes.length > 0 && completedTriumphs === triumphHashes.length,
  };
}

type ProgressData = 'profile Triumph records' | 'character Triumph records' | 'Collectibles' | 'checklists';

export type ProgressAvailability = { available: true } | { available: false; missing: ProgressData[] };

/**
 * Whether the profile actually returned the progress data the tracker needs.
 * Check this before building views: missing data must read as "unavailable", never as zero progress.
 * Bungie's own privacy flag isn't a usable signal: records come back marked Private with full data.
 */
export function checkProgressAvailability(input: SealProgressInput): ProgressAvailability {
  const missing: ProgressData[] = [];
  if (input.profileRecords === undefined) missing.push('profile Triumph records');
  if (input.characterRecords === undefined) missing.push('character Triumph records');
  // Collectibles only matter when some Triumph is broken down by a Badge.
  if (Object.keys(input.collectorBadges ?? {}).length > 0 && input.profileCollectibles === undefined) {
    missing.push('Collectibles');
  }
  // Likewise checklists, when some Triumph is itemised by one.
  if (Object.keys(input.checklistTriumphs ?? {}).length > 0 && input.profileChecklists === undefined) {
    missing.push('checklists');
  }
  return missing.length ? { available: false, missing } : { available: true };
}

export interface SealDetailInput extends SealProgressInput {
  records: RecordTable;
  objectives: ObjectiveTable;
  /** Needed for Collector Triumphs; without it they fall back to their counter. */
  collectibles?: CollectibleTable;
  /** Needed for checklist-itemised Triumphs; without it they fall back to their counter. */
  checklists?: ChecklistTable;
}

export interface CollectibleView {
  hash: number;
  name: string;
  icon: string | undefined;
  acquired: boolean;
  /** Bungie's "how to get it" text, e.g. 'Source: "Chief Investigator" Triumph'. */
  source: string;
  /** The Triumph whose reward is this Collectible's item, when exactly one Triumph gives it. */
  rewardedBy?: { hash: number; name: string };
}

export interface ObjectiveView {
  hash: number;
  label: string;
  /** Capped at completionValue: Bungie can report overshoot (e.g. 2 of 1). */
  progress: number;
  completionValue: number;
  complete: boolean;
}

/**
 * How far a Triumph can be broken down: named Objectives, a single counter, or (for a
 * Collector Triumph) the Collectibles of its Badge's class set closest to complete.
 */
export type TriumphBreakdown =
  | { kind: 'objectives'; objectives: ObjectiveView[] }
  | { kind: 'counter'; counter: ObjectiveView }
  | {
      kind: 'collectibles';
      /** The class set shown: the one with the most Collectibles acquired. */
      className: string;
      acquired: number;
      total: number;
      collectibles: CollectibleView[];
    }
  /** A counter-only Triumph itemised by a Bungie checklist, e.g. Jade Rabbits for "Rice Cakes shared". */
  | { kind: 'checklist'; checklist: ChecklistView };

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
  /** For per-character Triumphs: the character whose progress is shown (the one furthest along). */
  character?: { characterId: string; className: string };
}

export interface SealDetail {
  seal: SealSummary;
  triumphs: TriumphView[];
}

/**
 * One Seal's Triumphs, broken down as far as the API allows, incomplete first.
 * Invisible Triumphs are left out: the game hides them entirely (typically a past season's or
 * event's Triumphs) and they don't count toward the Title.
 */
export function buildSealDetail(input: SealDetailInput, sealHash: number): SealDetail | undefined {
  const seal = buildSealGrid(input).find((s) => s.hash === sealHash);
  const node = input.presentationNodes[sealHash];
  if (!seal || !node) return undefined;

  const triumphs = node.children.records
    .filter(({ recordHash }) => !isInvisible(recordHash, input))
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
    breakdown:
      buildCollectorBreakdown(def.hash, input) ??
      buildChecklistBreakdown(def.hash, input) ??
      buildBreakdown(def, component, complete, input.objectives),
    ...(characterId && { character: { characterId, className: className(classType) } }),
  };
}

/**
 * For a Collector Triumph in the mapping: its Badge's class set with the most Collectibles
 * acquired (first class on ties). Undefined when the Triumph isn't mapped or the data is missing.
 */
function buildCollectorBreakdown(recordHash: number, input: SealDetailInput): TriumphBreakdown | undefined {
  const badge = input.presentationNodes[input.collectorBadges?.[recordHash] ?? -1];
  if (!badge || !input.collectibles) return undefined;

  let best: Extract<TriumphBreakdown, { kind: 'collectibles' }> | undefined;
  for (const { presentationNodeHash } of badge.children.presentationNodes) {
    const classSet = input.presentationNodes[presentationNodeHash];
    if (!classSet) continue;
    const collectibles = (classSet.children.collectibles ?? [])
      .map(({ collectibleHash }) => input.collectibles![collectibleHash])
      .filter((def) => def !== undefined)
      .map(
        (def): CollectibleView => ({
          hash: def.hash,
          name: def.displayProperties.name,
          icon: def.displayProperties.hasIcon ? def.displayProperties.icon : undefined,
          acquired: isAcquired(def.hash, input),
          source: def.sourceString,
          ...withRewardingTriumph(def.itemHash, input.records),
        }),
      );
    const acquired = collectibles.filter((c) => c.acquired).length;
    if (!best || acquired > best.acquired) {
      best = {
        kind: 'collectibles',
        className: classSet.displayProperties.name,
        acquired,
        total: collectibles.length,
        collectibles,
      };
    }
  }
  return best;
}

/**
 * The Triumph that rewards an item, when the link is unambiguous: exactly one distinct named
 * Triumph lists the item in its rewards. Items such as Bright Dust or raid loot are rewarded by
 * many Triumphs, where Bungie's source text alone says it better.
 */
function withRewardingTriumph(itemHash: number, records: RecordTable): Pick<CollectibleView, 'rewardedBy'> {
  const candidates = rewardIndex(records).get(itemHash) ?? [];
  const names = new Set(candidates.map((r) => r.displayProperties.name));
  if (names.size !== 1) return {};
  const [record] = candidates;
  return { rewardedBy: { hash: record.hash, name: record.displayProperties.name } };
}

const rewardIndexes = new WeakMap<RecordTable, Map<number, RecordDefinition[]>>();

/** item hash -> Triumphs that reward it; built once per record table. */
function rewardIndex(records: RecordTable): Map<number, RecordDefinition[]> {
  let index = rewardIndexes.get(records);
  if (!index) {
    index = new Map();
    for (const record of Object.values(records)) {
      if (record.redacted || !record.displayProperties.name) continue;
      for (const { itemHash } of record.rewardItems ?? []) {
        const list = index.get(itemHash) ?? [];
        list.push(record);
        index.set(itemHash, list);
      }
    }
    rewardIndexes.set(records, index);
  }
  return index;
}

/** For a Triumph in the checklist mapping: that checklist's entries, found or not. */
function buildChecklistBreakdown(recordHash: number, input: SealDetailInput): TriumphBreakdown | undefined {
  const def = input.checklists?.[input.checklistTriumphs?.[recordHash] ?? -1];
  const checklist = def && buildChecklist(def, input);
  return checklist && { kind: 'checklist', checklist };
}

/** Acquired at profile level or on any character (per-character Collectibles, e.g. armour). */
function isAcquired(collectibleHash: number, input: SealProgressInput): boolean {
  const states = [
    input.profileCollectibles?.[collectibleHash],
    ...Object.values(input.characterCollectibles ?? {}).map((c) => c.collectibles[collectibleHash]),
  ];
  return states.some((s) => s !== undefined && (s.state & CollectibleState.NotAcquired) === 0);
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

/** Bungie hides this Triumph entirely for the player (record state Invisible). */
function isInvisible(recordHash: number, input: SealProgressInput): boolean {
  const { component } = pickRecordComponent(recordHash, input);
  return component !== undefined && (component.state & RecordState.Invisible) !== 0;
}

/** A Triumph is complete once its objectives are done, at profile level or on any character. */
function isTriumphComplete(recordHash: number, input: SealProgressInput): boolean {
  return isComplete(pickRecordComponent(recordHash, input).component);
}
