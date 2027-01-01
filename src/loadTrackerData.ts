import { BungieClient, type DefinitionTables, type Player } from './bungie/client';
import { cachedDefinitionTable } from './bungie/definitionCache';
import type { ManifestInfo } from './bungie/types';
import checklistTriumphMap from './progress/checklistTriumphs.json';
import collectorBadgeMap from './progress/collectorBadges.json';
import type { SealDetailInput } from './progress/sealProgress';

/** Collector Triumph hash -> Badge hash, from the reviewed, committed mapping file. */
const collectorBadges: Record<string, number> = Object.fromEntries(
  collectorBadgeMap.mappings.map((m) => [m.triumphHash, m.badgeHash]),
);

/** Counter-only Triumph hash -> the checklist that itemises it, from the reviewed mapping file. */
const checklistTriumphs: Record<string, number> = Object.fromEntries(
  checklistTriumphMap.mappings.map((m) => [m.triumphHash, m.checklistHash]),
);

export interface TrackerData {
  player: Player;
  /** Everything the Seal progress module needs, for both the grid and a Seal's detail. */
  progressInput: SealDetailInput;
  /** When the profile (not the definitions) was last fetched. */
  profileFetchedAt: Date;
}

/** First load: definitions, the player lookup and their profile. */
export async function loadTrackerData(apiKey: string, bungieName: string): Promise<TrackerData> {
  const client = new BungieClient(apiKey);
  const [settings, manifest, player] = await Promise.all([
    client.getSettings(),
    client.getManifest(),
    client.findPlayer(bungieName),
  ]);
  const [presentationNodes, records, objectives, collectibles, checklists, profile] = await Promise.all([
    definitions(client, manifest, 'DestinyPresentationNodeDefinition'),
    definitions(client, manifest, 'DestinyRecordDefinition'),
    definitions(client, manifest, 'DestinyObjectiveDefinition'),
    definitions(client, manifest, 'DestinyCollectibleDefinition'),
    definitions(client, manifest, 'DestinyChecklistDefinition'),
    loadProfileState(client, player),
  ]);

  return {
    player,
    progressInput: {
      activeSealsRootNodeHash: settings.destiny2CoreSettings.activeSealsRootNodeHash,
      presentationNodes,
      records,
      objectives,
      collectibles,
      collectorBadges,
      checklists,
      checklistTriumphs,
      ...profile,
    },
    profileFetchedAt: new Date(),
  };
}

/** A definition table from the browser cache when it matches the current manifest version. */
function definitions<K extends keyof DefinitionTables>(client: BungieClient, manifest: ManifestInfo, table: K) {
  return cachedDefinitionTable(table, manifest.version, () => client.getDefinitionTable(manifest, table));
}

/** Refresh: re-fetch only the player's profile, keeping the definitions already loaded. */
export async function refreshProfile(apiKey: string, data: TrackerData): Promise<TrackerData> {
  const profile = await loadProfileState(new BungieClient(apiKey), data.player);
  return { ...data, progressInput: { ...data.progressInput, ...profile }, profileFetchedAt: new Date() };
}

async function loadProfileState(client: BungieClient, player: Player) {
  const profile = await client.getProfile(player);
  return {
    profileRecords: profile.profileRecords?.data?.records,
    characterRecords: profile.characterRecords?.data,
    characters: profile.characters?.data,
    profileCollectibles: profile.profileCollectibles?.data?.collectibles,
    characterCollectibles: profile.characterCollectibles?.data,
    profileChecklists: profile.profileProgression?.data?.checklists,
    characterChecklists: profile.characterProgressions?.data
      ? Object.fromEntries(
          Object.entries(profile.characterProgressions.data).map(([id, c]) => [id, c.checklists ?? {}]),
        )
      : undefined,
  } satisfies Partial<SealDetailInput>;
}
