import { BungieClient } from './bungie/client';
import { buildSealGrid, type SealSummary } from './progress/sealProgress';

export interface SealGridData {
  playerName: string;
  seals: SealSummary[];
}

/** Fetches everything the Seal grid needs from Bungie and builds it. */
export async function loadSealGrid(apiKey: string, bungieName: string): Promise<SealGridData> {
  const client = new BungieClient(apiKey);
  const [settings, manifest, player] = await Promise.all([
    client.getSettings(),
    client.getManifest(),
    client.findPlayer(bungieName),
  ]);
  const [presentationNodes, profile] = await Promise.all([
    client.getPresentationNodes(manifest),
    client.getProfile(player),
  ]);

  const seals = buildSealGrid({
    activeSealsRootNodeHash: settings.destiny2CoreSettings.activeSealsRootNodeHash,
    presentationNodes,
    profileRecords: profile.profileRecords?.data?.records,
    characterRecords: profile.characterRecords?.data,
  });
  return { playerName: player.displayName, seals };
}
