import { BungieClient, type Player } from './bungie/client';
import type { SealDetailInput } from './progress/sealProgress';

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
  const [presentationNodes, records, objectives, profile] = await Promise.all([
    client.getDefinitionTable(manifest, 'DestinyPresentationNodeDefinition'),
    client.getDefinitionTable(manifest, 'DestinyRecordDefinition'),
    client.getDefinitionTable(manifest, 'DestinyObjectiveDefinition'),
    loadProfileState(client, player),
  ]);

  return {
    player,
    progressInput: {
      activeSealsRootNodeHash: settings.destiny2CoreSettings.activeSealsRootNodeHash,
      presentationNodes,
      records,
      objectives,
      ...profile,
    },
    profileFetchedAt: new Date(),
  };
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
  } satisfies Partial<SealDetailInput>;
}
