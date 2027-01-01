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

  it('computes % complete as the share of Triumphs complete', () => {
    const beyondLight = buildSealGrid(input({ profileRecords: firstNComplete(BEYOND_LIGHT, 4) })).find(
      (s) => s.hash === BEYOND_LIGHT,
    )!;

    expect(beyondLight.totalTriumphs).toBe(11);
    expect(beyondLight.completedTriumphs).toBe(4);
    expect(beyondLight.fractionComplete).toBeCloseTo(4 / 11);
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

  it('sorts Seals by % complete, highest first', () => {
    const grid = buildSealGrid(
      input({
        profileRecords: {
          ...firstNComplete(LAST_WISH, 4), // 25%
          ...firstNComplete(WITCH_QUEEN, 8), // 89%
          ...firstNComplete(BEYOND_LIGHT, 11), // 100%
          ...firstNComplete(UNDERTAKER, 5), // 50%
        },
      }),
    );

    expect(grid.map((s) => s.hash)).toEqual([BEYOND_LIGHT, WITCH_QUEEN, UNDERTAKER, LAST_WISH]);
  });
});
