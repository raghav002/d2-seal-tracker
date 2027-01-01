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
  };
  redacted: boolean;
}

export type PresentationNodeTable = Record<string, PresentationNodeDefinition>;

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
