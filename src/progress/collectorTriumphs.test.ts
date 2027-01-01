import { describe, expect, it } from 'vitest';
import presentationNodes from './__fixtures__/presentationNodes.json';
import records from './__fixtures__/records.json';
import objectives from './__fixtures__/objectives.json';
import badgeFixture from './__fixtures__/europanCollectorBadge.json';
import {
  CollectibleState,
  RecordState,
  type CollectibleComponentMap,
  type CollectibleTable,
  type ObjectiveTable,
  type PresentationNodeTable,
  type RecordTable,
} from '../bungie/types';
import { buildSealDetail, checkProgressAvailability, type SealDetailInput, type TriumphView } from './sealProgress';

const BEYOND_LIGHT = 79180995;
const WITCH_QUEEN = 3061040177;
const EUROPAN_COLLECTOR = 2949079885; // Triumph: single unnamed 0/1 objective
const EUROPAN_COLLECTOR_BADGE = 2078340986;
const THRONE_WORLD_COLLECTOR = 1006785931; // a Collector Triumph left out of the mapping below

const nodes = { ...presentationNodes, ...badgeFixture.presentationNodes } as unknown as PresentationNodeTable;
const collectibles = badgeFixture.collectibles as unknown as CollectibleTable;
const classSet = (name: string) =>
  nodes[EUROPAN_COLLECTOR_BADGE].children.presentationNodes
    .map((c) => nodes[c.presentationNodeHash])
    .find((n) => n.displayProperties.name === name)!
    .children.collectibles!.map((c) => c.collectibleHash);
const [titanSet, hunterSet] = [classSet('Titan'), classSet('Hunter')];
const hunterOnly = hunterSet.filter((h) => !titanSet.includes(h)); // Hunter armour
const shared = titanSet.filter((h) => hunterSet.includes(h)); // weapons, any class

const acquired = { state: 0 };
const notAcquired = { state: CollectibleState.NotAcquired };
const states = (hashes: number[], state: { state: number }): CollectibleComponentMap =>
  Object.fromEntries(hashes.map((h) => [h, state]));

function input(overrides: Partial<SealDetailInput> = {}): SealDetailInput {
  return {
    activeSealsRootNodeHash: 616318467,
    presentationNodes: nodes,
    records: records as unknown as RecordTable,
    objectives: objectives as unknown as ObjectiveTable,
    collectibles,
    collectorBadges: { [EUROPAN_COLLECTOR]: EUROPAN_COLLECTOR_BADGE },
    profileRecords: { [EUROPAN_COLLECTOR]: { state: RecordState.ObjectiveNotCompleted } },
    characterRecords: {},
    profileCollectibles: states([...titanSet, ...hunterSet], notAcquired),
    characterCollectibles: {},
    ...overrides,
  };
}

const triumph = (detailInput: SealDetailInput, sealHash: number, hash: number): TriumphView =>
  buildSealDetail(detailInput, sealHash)!.triumphs.find((t) => t.hash === hash)!;

describe('Collector Triumphs', () => {
  it("lists the Badge's class set closest to complete, each Collectible acquired or not, with its source", () => {
    // 10 weapons at profile level; the Hunter also has 3 pieces of Hunter armour on their character.
    const t = triumph(
      input({
        profileCollectibles: { ...states([...titanSet, ...hunterSet], notAcquired), ...states(shared.slice(0, 10), acquired) },
        characterCollectibles: { hunterId: { collectibles: states(hunterOnly.slice(0, 3), acquired) } },
      }),
      BEYOND_LIGHT,
      EUROPAN_COLLECTOR,
    );

    expect(t.breakdown.kind).toBe('collectibles');
    if (t.breakdown.kind !== 'collectibles') return;
    expect(t.breakdown.className).toBe('Hunter');
    expect(t.breakdown.total).toBe(hunterSet.length);
    expect(t.breakdown.acquired).toBe(13);
    expect(t.breakdown.collectibles.map((c) => c.hash)).toEqual(hunterSet);
    const cowl = t.breakdown.collectibles.find((c) => c.name === 'Crystocrene Cowl')!;
    expect(cowl.source).toMatch(/\S/);
    expect(t.breakdown.collectibles.filter((c) => c.acquired).map((c) => c.hash).sort()).toEqual(
      [...shared.slice(0, 10), ...hunterOnly.slice(0, 3)].sort(),
    );
  });

  it('keeps the first class on a tie', () => {
    const t = triumph(input({ profileCollectibles: states(shared.slice(0, 4), acquired) }), BEYOND_LIGHT, EUROPAN_COLLECTOR);

    expect(t.breakdown).toMatchObject({ kind: 'collectibles', className: 'Titan', acquired: 4 });
  });

  it("keeps the Triumph's own completion from its record", () => {
    const t = triumph(
      input({ profileRecords: { [EUROPAN_COLLECTOR]: { state: RecordState.RecordRedeemed } } }),
      BEYOND_LIGHT,
      EUROPAN_COLLECTOR,
    );

    expect(t.complete).toBe(true);
    expect(t.breakdown.kind).toBe('collectibles');
  });

  it('falls back to the counter for a Collector Triumph with no mapping entry', () => {
    const t = triumph(
      input({ profileRecords: { [THRONE_WORLD_COLLECTOR]: { state: RecordState.ObjectiveNotCompleted } } }),
      WITCH_QUEEN,
      THRONE_WORLD_COLLECTOR,
    );

    expect(t.breakdown.kind).toBe('counter');
  });

  it('falls back to the counter when Collectible definitions are missing', () => {
    expect(triumph(input({ collectibles: undefined }), BEYOND_LIGHT, EUROPAN_COLLECTOR).breakdown.kind).toBe('counter');
  });

  describe('rewarding Triumph', () => {
    const LAST_FLIGHT_HOME = 155612418; // item rewarded by the "Europan Tour" Triumph
    const EUROPAN_TOUR = 1961610045;
    const withTour = { ...(records as unknown as RecordTable), ...(badgeFixture.records as unknown as RecordTable) };
    const collectible = (detailInput: SealDetailInput, hash: number) => {
      const t = triumph(detailInput, BEYOND_LIGHT, EUROPAN_COLLECTOR);
      if (t.breakdown.kind !== 'collectibles') throw new Error('expected a collectibles breakdown');
      return t.breakdown.collectibles.find((c) => c.hash === hash)!;
    };

    it("names the Triumph whose reward is the Collectible's item", () => {
      expect(collectible(input({ records: withTour }), LAST_FLIGHT_HOME).rewardedBy).toEqual({
        hash: EUROPAN_TOUR,
        name: 'Europan Tour',
      });
    });

    it('shows only the source text when no Triumph rewards the item', () => {
      // A weapon in every class set (so it's in the Titan set shown on a tie) that no Triumph rewards.
      const weapon = collectible(input({ records: withTour }), shared.find((h) => h !== LAST_FLIGHT_HOME)!);

      expect(weapon.rewardedBy).toBeUndefined();
      expect(weapon.source).toMatch(/\S/);
    });

    it('names no Triumph when several differently named Triumphs reward the item', () => {
      const tour = withTour[EUROPAN_TOUR];
      const rival = { ...tour, hash: 42, displayProperties: { ...tour.displayProperties, name: 'Another Triumph' } };

      expect(collectible(input({ records: { ...withTour, 42: rival } }), LAST_FLIGHT_HOME).rewardedBy).toBeUndefined();
    });
  });

  it('reports Collectibles as unavailable when the component returned no data', () => {
    expect(checkProgressAvailability(input({ profileCollectibles: undefined }))).toEqual({
      available: false,
      missing: ['Collectibles'],
    });
    expect(checkProgressAvailability(input())).toEqual({ available: true });
  });
});
