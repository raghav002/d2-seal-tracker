import { describe, expect, it } from 'vitest';
import presentationNodes from './__fixtures__/presentationNodes.json';
import { RecordState, type PresentationNodeTable, type RecordComponentMap } from '../bungie/types';
import { buildSealGrid, checkProgressAvailability, type SealProgressInput } from './sealProgress';

const ACTIVE_ROOT = 616318467;
const BEYOND_LIGHT = 79180995;
const WITCH_QUEEN = 3061040177;
const UNDERTAKER = 347825339;
const LAST_WISH = 1486062207;
const HERETIC_LEGACY = 1270675698;

const nodes = presentationNodes as unknown as PresentationNodeTable;
const triumphsOf = (sealHash: number) => nodes[sealHash].children.records.map((r) => r.recordHash);

const done = { state: RecordState.RecordRedeemed };
const notDone = { state: RecordState.ObjectiveNotCompleted };

/** Record states where the first `n` Triumphs of a Seal are complete and the rest are not. */
function firstNComplete(sealHash: number, n: number): RecordComponentMap {
  return Object.fromEntries(triumphsOf(sealHash).map((hash, i) => [hash, i < n ? done : notDone]));
}

function input(overrides: Partial<SealProgressInput> = {}): SealProgressInput {
  return {
    activeSealsRootNodeHash: ACTIVE_ROOT,
    presentationNodes: nodes,
    profileRecords: {},
    characterRecords: {},
    ...overrides,
  };
}

describe('buildSealGrid', () => {
  it('lists every active Seal and no Retired Seal', () => {
    const hashes = buildSealGrid(input()).map((s) => s.hash);

    expect(hashes).toHaveLength(4);
    expect(hashes).toEqual(expect.arrayContaining([BEYOND_LIGHT, WITCH_QUEEN, UNDERTAKER, LAST_WISH]));
    expect(hashes).not.toContain(HERETIC_LEGACY);
  });

  it('includes a Seal that Bungie types as a category node', () => {
    expect(nodes[UNDERTAKER].nodeType).not.toBe(3);
    expect(buildSealGrid(input()).map((s) => s.hash)).toContain(UNDERTAKER);
  });

  it('shows name and icon for each Seal', () => {
    const beyondLight = buildSealGrid(input()).find((s) => s.hash === BEYOND_LIGHT)!;

    expect(beyondLight.name).toBe('Beyond Light');
    expect(beyondLight.icon).toMatch(/^\/common\/destiny2_content\/icons\/.+\.png$/);
  });

  describe('progress toward the Title', () => {
    const titleOf = (sealHash: number) => nodes[sealHash].completionRecordHash!;
    /** The Title record's live state: one objective counting Triumphs done out of needed. */
    const titleRecord = (progress: number, completionValue: number) => ({
      state: progress >= completionValue ? RecordState.CanEquipTitle | RecordState.RecordRedeemed : notDone.state,
      objectives: [{ objectiveHash: 1, progress, completionValue, complete: progress >= completionValue }],
    });
    const sealIn = (profileRecords: RecordComponentMap, sealHash: number) =>
      buildSealGrid(input({ profileRecords })).find((s) => s.hash === sealHash)!;

    it("uses the Title's own count, which can need fewer Triumphs than the Seal lists", () => {
      // Like Crucible live: 12 listed, the Title needs 6 and counts 4 done.
      const seal = sealIn({ ...firstNComplete(LAST_WISH, 2), [titleOf(LAST_WISH)]: titleRecord(4, 6) }, LAST_WISH);

      expect(seal.triumphsNeeded).toBe(6);
      expect(seal.completedTriumphs).toBe(4);
      expect(seal.fractionComplete).toBeCloseTo(4 / 6);
      expect(seal.complete).toBe(false);
    });

    it('counts a Seal complete once its Title is, even with listed Triumphs left undone', () => {
      // Like Champ live: Title 8/8 earned while most listed Triumphs show incomplete.
      const seal = sealIn({ ...firstNComplete(LAST_WISH, 0), [titleOf(LAST_WISH)]: titleRecord(8, 8) }, LAST_WISH);

      expect(seal.complete).toBe(true);
      expect(seal.fractionComplete).toBe(1);
      expect(seal.completedTriumphs).toBe(8);
    });

    it('falls back to the share of Triumphs complete when the Title record has no state', () => {
      const seal = sealIn(firstNComplete(BEYOND_LIGHT, 4), BEYOND_LIGHT);

      expect(seal.triumphsNeeded).toBe(11);
      expect(seal.completedTriumphs).toBe(4);
      expect(seal.fractionComplete).toBeCloseTo(4 / 11);
      expect(seal.complete).toBe(false);
      expect(sealIn(firstNComplete(BEYOND_LIGHT, 11), BEYOND_LIGHT).complete).toBe(true);
    });
  });

  it('counts a Triumph with missing progress data as not complete', () => {
    const grid = buildSealGrid(input({ profileRecords: undefined, characterRecords: undefined }));

    expect(grid.every((s) => s.completedTriumphs === 0)).toBe(true);
  });

  it('reports progress as unavailable when record data is missing, rather than as zero', () => {
    expect(checkProgressAvailability(input({ profileRecords: undefined, characterRecords: undefined }))).toEqual({
      available: false,
      missing: ['profile Triumph records', 'character Triumph records'],
    });
    expect(checkProgressAvailability(input({ characterRecords: undefined }))).toEqual({
      available: false,
      missing: ['character Triumph records'],
    });
  });

  it('reports progress as available when both record components returned data', () => {
    expect(checkProgressAvailability(input())).toEqual({ available: true });
  });

  it('counts a per-character Triumph complete when any one character has finished it', () => {
    const [first, second] = triumphsOf(WITCH_QUEEN);
    const grid = buildSealGrid(
      input({
        characterRecords: {
          hunter: { records: { [first]: done, [second]: notDone } },
          titan: { records: { [first]: notDone, [second]: notDone } },
        },
      }),
    );

    expect(grid.find((s) => s.hash === WITCH_QUEEN)!.completedTriumphs).toBe(1);
  });

  it('sorts Seals by % complete, highest first, with earned Titles last', () => {
    const grid = buildSealGrid(
      input({
        profileRecords: {
          ...firstNComplete(LAST_WISH, 4), // 25%
          ...firstNComplete(WITCH_QUEEN, 8), // 89%
          ...firstNComplete(BEYOND_LIGHT, 11), // 100%: Title earned
          ...firstNComplete(UNDERTAKER, 5), // 50%
        },
      }),
    );

    expect(grid.map((s) => s.hash)).toEqual([WITCH_QUEEN, UNDERTAKER, LAST_WISH, BEYOND_LIGHT]);
    expect(grid.at(-1)!.complete).toBe(true);
  });

  it('sorts an earned Title last even when another Seal has a higher %', () => {
    // A Title can be earned without every listed Triumph (it may need fewer than the Seal lists),
    // so its % isn't what decides order: being complete is.
    const titleOf = (sealHash: number) => nodes[sealHash].completionRecordHash!;
    const grid = buildSealGrid(
      input({
        profileRecords: {
          ...firstNComplete(WITCH_QUEEN, 8), // 89%, not earned
          ...firstNComplete(LAST_WISH, 1),
          [titleOf(LAST_WISH)]: {
            state: RecordState.RecordRedeemed,
            objectives: [{ objectiveHash: 1, progress: 4, completionValue: 4, complete: true }],
          },
        },
      }),
    );

    expect(grid[0].hash).toBe(WITCH_QUEEN);
    expect(grid.at(-1)!.hash).toBe(LAST_WISH);
  });
});
