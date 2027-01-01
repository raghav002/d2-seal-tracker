import {
  RecordState,
  type PresentationNodeTable,
  type RecordComponent,
  type RecordComponentMap,
} from '../bungie/types';

export interface SealProgressInput {
  /** From Bungie's global settings: the root node whose children are the Seals that can still be earned. */
  activeSealsRootNodeHash: number;
  presentationNodes: PresentationNodeTable;
  /** Profile-scoped record states. */
  profileRecords: RecordComponentMap | undefined;
  /** Per-character record states, keyed by character id. */
  characterRecords: Record<string, { records: RecordComponentMap }> | undefined;
}

export interface SealSummary {
  hash: number;
  name: string;
  description: string;
  icon: string | undefined;
  completedTriumphs: number;
  totalTriumphs: number;
  /** 0–1 share of the Seal's Triumphs that are complete. */
  fractionComplete: number;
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
      const triumphHashes = node.children.records.map((r) => r.recordHash);
      const completedTriumphs = triumphHashes.filter((hash) => isTriumphComplete(hash, input)).length;
      const totalTriumphs = triumphHashes.length;
      return {
        hash: node.hash,
        name: node.displayProperties.name,
        description: node.displayProperties.description,
        icon: node.displayProperties.hasIcon ? node.displayProperties.icon : undefined,
        completedTriumphs,
        totalTriumphs,
        fractionComplete: totalTriumphs === 0 ? 0 : completedTriumphs / totalTriumphs,
      };
    });

  // Stable sort: ties keep Bungie's own order.
  return seals.sort((a, b) => b.fractionComplete - a.fractionComplete);
}

/** A Triumph is complete once its objectives are done, at profile level or on any character. */
function isTriumphComplete(recordHash: number, input: SealProgressInput): boolean {
  const states: (RecordComponent | undefined)[] = [
    input.profileRecords?.[recordHash],
    ...Object.values(input.characterRecords ?? {}).map((c) => c.records[recordHash]),
  ];
  return states.some((r) => r !== undefined && (r.state & RecordState.ObjectiveNotCompleted) === 0);
}
