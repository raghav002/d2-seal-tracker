// Minimal shapes of the Bungie.net API responses this app reads.
// Only the fields we use are typed; see Bungie's openapi.json for the full schemas.

export interface BungieResponse<T> {
  Response: T;
  ErrorCode: number;
  ErrorStatus: string;
  Message: string;
}

export interface DisplayProperties {
  name: string;
  description: string;
  icon?: string;
  hasIcon: boolean;
}

export interface PresentationNodeDefinition {
  hash: number;
  displayProperties: DisplayProperties;
  nodeType: number;
  completionRecordHash?: number;
  children: {
    presentationNodes: { presentationNodeHash: number }[];
    records: { recordHash: number }[];
    collectibles?: { collectibleHash: number }[];
  };
  redacted: boolean;
}

export type PresentationNodeTable = Record<string, PresentationNodeDefinition>;

export interface RecordDefinition {
  hash: number;
  displayProperties: DisplayProperties;
  /** 0 = profile-wide, 1 = tracked per character. */
  scope: number;
  objectiveHashes?: number[];
  intervalInfo?: { intervalObjectives: { intervalObjectiveHash: number }[] };
  stateInfo?: { obscuredName: string; obscuredDescription: string };
  /** Items granted for completing the Triumph; matches a Collectible's itemHash. */
  rewardItems?: { itemHash: number }[];
  redacted: boolean;
}

export type RecordTable = Record<string, RecordDefinition>;

export interface ObjectiveDefinition {
  hash: number;
  progressDescription: string;
  completionValue: number;
}

export type ObjectiveTable = Record<string, ObjectiveDefinition>;

export interface CollectibleDefinition {
  hash: number;
  displayProperties: DisplayProperties;
  /** Free-text "how to get it", e.g. 'Source: "Chief Investigator" Triumph'. */
  sourceString: string;
  itemHash: number;
  redacted: boolean;
}

export type CollectibleTable = Record<string, CollectibleDefinition>;

/** DestinyCollectibleState bit flags. */
export const CollectibleState = {
  NotAcquired: 1,
  Obscured: 2,
  Invisible: 4,
} as const;

export type CollectibleComponentMap = Record<string, { state: number }>;

export interface ChecklistDefinition {
  hash: number;
  displayProperties: DisplayProperties;
  /** 0 = profile-wide, 1 = tracked per character. */
  scope: number;
  /** Entries carry only a name (e.g. "Rabbit #1"): no location or icon. */
  entries: { hash: number; displayProperties: DisplayProperties }[];
  redacted: boolean;
}

export type ChecklistTable = Record<string, ChecklistDefinition>;

/** Checklist hash -> entry hash -> found. */
export type ChecklistStateMap = Record<string, Record<string, boolean>>;

/** DestinyRecordState bit flags. */
export const RecordState = {
  RecordRedeemed: 1,
  RewardUnavailable: 2,
  ObjectiveNotCompleted: 4,
  Obscured: 8,
  Invisible: 16,
  EntitlementUnowned: 32,
  CanEquipTitle: 64,
} as const;

export interface ObjectiveProgress {
  objectiveHash: number;
  progress?: number;
  completionValue: number;
  complete: boolean;
}

export interface RecordComponent {
  state: number;
  objectives?: ObjectiveProgress[];
  intervalObjectives?: ObjectiveProgress[];
}

export type RecordComponentMap = Record<string, RecordComponent>;

export interface UserInfoCard {
  membershipType: number;
  membershipId: string;
  displayName: string;
  bungieGlobalDisplayName?: string;
  bungieGlobalDisplayNameCode?: number;
  crossSaveOverride: number;
}

export interface ProfileResponse {
  profileRecords?: { data?: { records: RecordComponentMap }; privacy: number };
  characterRecords?: {
    data?: Record<string, { records: RecordComponentMap }>;
    privacy: number;
  };
  characters?: {
    data?: Record<string, { characterId: string; classType: number }>;
    privacy: number;
  };
  profileProgression?: { data?: { checklists: ChecklistStateMap }; privacy: number };
  characterProgressions?: {
    data?: Record<string, { checklists?: ChecklistStateMap }>;
    privacy: number;
  };
  profileCollectibles?: { data?: { collectibles: CollectibleComponentMap }; privacy: number };
  characterCollectibles?: {
    data?: Record<string, { collectibles: CollectibleComponentMap }>;
    privacy: number;
  };
}

export interface CoreSettings {
  destiny2CoreSettings: {
    activeSealsRootNodeHash: number;
    legacySealsRootNodeHash: number;
  };
}

export interface ManifestInfo {
  version: string;
  jsonWorldComponentContentPaths: Record<string, Record<string, string>>;
}
