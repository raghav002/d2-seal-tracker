import { BungieClient } from './bungie/client';
import type { SealDetailInput } from './progress/sealProgress';

export interface TrackerData {
  playerName: string;
  /** Everything the Seal progress module needs, for both the grid and a Seal's detail. */
  progressInput: SealDetailInput;
}

/** Fetches the definitions and the player's profile from Bungie. */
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
    client.getProfile(player),
  ]);

  return {
    playerName: player.displayName,
    progressInput: {
      activeSealsRootNodeHash: settings.destiny2CoreSettings.activeSealsRootNodeHash,
      presentationNodes,
      records,
      objectives,
      profileRecords: profile.profileRecords?.data?.records,
      characterRecords: profile.characterRecords?.data,
    },
  };
}
