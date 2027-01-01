// Thin wrapper around the Bungie.net HTTP API. No business logic lives here.
import type {
  BungieResponse,
  ChecklistTable,
  CollectibleTable,
  CoreSettings,
  ManifestInfo,
  ObjectiveTable,
  PresentationNodeTable,
  ProfileResponse,
  RecordTable,
  UserInfoCard,
} from './types';

export const BUNGIE_ORIGIN = 'https://www.bungie.net';

/** The manifest definition tables this app reads, by Bungie's table name. */
export interface DefinitionTables {
  DestinyPresentationNodeDefinition: PresentationNodeTable;
  DestinyRecordDefinition: RecordTable;
  DestinyObjectiveDefinition: ObjectiveTable;
  DestinyCollectibleDefinition: CollectibleTable;
  DestinyChecklistDefinition: ChecklistTable;
}

export class BungieApiError extends Error {
  constructor(
    message: string,
    readonly errorStatus: string,
  ) {
    super(message);
    this.name = 'BungieApiError';
  }
}

export class PlayerNotFoundError extends Error {
  constructor(bungieName: string) {
    super(`No Destiny 2 player found for Bungie name "${bungieName}".`);
    this.name = 'PlayerNotFoundError';
  }
}

export interface Player {
  membershipType: number;
  membershipId: string;
  displayName: string;
}

/** Profile components: 100 Profiles, 104 ProfileProgression, 200 Characters, 202 CharacterProgressions, 800 Collectibles, 900 Records. */
const PROFILE_COMPONENTS = [100, 104, 200, 202, 800, 900];

export class BungieClient {
  constructor(private readonly apiKey: string) {}

  async getSettings(): Promise<CoreSettings> {
    return this.platform<CoreSettings>('/Settings/');
  }

  async getManifest(): Promise<ManifestInfo> {
    return this.platform<ManifestInfo>('/Destiny2/Manifest/');
  }

  /** Downloads one definition table (e.g. DestinyPresentationNodeDefinition) from the manifest. */
  async getDefinitionTable<K extends keyof DefinitionTables>(
    manifest: ManifestInfo,
    table: K,
  ): Promise<DefinitionTables[K]> {
    const path = manifest.jsonWorldComponentContentPaths.en?.[table];
    if (!path) throw new BungieApiError(`Manifest has no ${table} table.`, 'ManifestIncomplete');
    // Static content: no API key, so the browser doesn't need a CORS preflight.
    const res = await fetch(BUNGIE_ORIGIN + path);
    if (!res.ok) throw new BungieApiError(`Definition download failed (HTTP ${res.status}).`, 'HttpError');
    return res.json() as Promise<DefinitionTables[K]>;
  }

  /** Resolves a Bungie name like "Guardian#1234" to the player's primary Destiny membership. */
  async findPlayer(bungieName: string): Promise<Player> {
    const hashAt = bungieName.lastIndexOf('#');
    const displayName = bungieName.slice(0, hashAt);
    const displayNameCode = Number(bungieName.slice(hashAt + 1));
    if (hashAt <= 0 || !Number.isInteger(displayNameCode)) throw new PlayerNotFoundError(bungieName);

    const cards = await this.platform<UserInfoCard[]>('/Destiny2/SearchDestinyPlayerByBungieName/-1/', {
      method: 'POST',
      body: JSON.stringify({ displayName, displayNameCode }),
    });
    const card = choosePrimaryMembership(cards);
    if (!card) throw new PlayerNotFoundError(bungieName);
    return {
      membershipType: card.membershipType,
      membershipId: card.membershipId,
      displayName: card.bungieGlobalDisplayName ?? card.displayName,
    };
  }

  async getProfile(player: Player): Promise<ProfileResponse> {
    return this.platform<ProfileResponse>(
      `/Destiny2/${player.membershipType}/Profile/${player.membershipId}/?components=${PROFILE_COMPONENTS.join(',')}`,
    );
  }

  private async platform<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${BUNGIE_ORIGIN}/Platform${path}`, {
      ...init,
      headers: {
        'X-API-Key': this.apiKey,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    let body: BungieResponse<T>;
    try {
      body = (await res.json()) as BungieResponse<T>;
    } catch {
      throw new BungieApiError(`Bungie API returned HTTP ${res.status}.`, 'HttpError');
    }
    if (body.ErrorCode !== 1) throw new BungieApiError(body.Message, body.ErrorStatus);
    return body.Response;
  }
}

/**
 * With Cross Save, every linked card names the primary platform in crossSaveOverride;
 * the primary card is the one on that platform. Without Cross Save, take the first card.
 */
function choosePrimaryMembership(cards: UserInfoCard[]): UserInfoCard | undefined {
  return cards.find((c) => c.crossSaveOverride !== 0 && c.crossSaveOverride === c.membershipType) ?? cards[0];
}
