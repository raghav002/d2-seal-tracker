import { describe, expect, it } from 'vitest';
import presentationNodes from './__fixtures__/presentationNodes.json';
import records from './__fixtures__/records.json';
import objectives from './__fixtures__/objectives.json';
import {
  RecordState,
  type ObjectiveTable,
  type PresentationNodeTable,
  type RecordComponentMap,
  type RecordTable,
} from '../bungie/types';
import { buildSealDetail, type SealDetailInput, type TriumphView } from './sealProgress';

const BEYOND_LIGHT = 79180995;
const HERETIC_LEGACY = 1270675698;
const TRAINING_COMPLETE = 798400497; // 3 named Objectives
const MASTERFUL_SABOTEUR = 1726056119; // single counter, 0/7
const FALLEN_BRIG_BRIGADE = 1336410330; // tiered: 10 / 15 / 25 / 50
const AUGMENTED_OBSESSION = 1121652081; // per-character, 8 named Objectives

const complete = RecordState.RecordRedeemed;
const incomplete = RecordState.ObjectiveNotCompleted;

function input(profileRecords: RecordComponentMap, characterRecords: SealDetailInput['characterRecords'] = {}) {
  return {
    activeSealsRootNodeHash: 616318467,
    presentationNodes: presentationNodes as unknown as PresentationNodeTable,
    records: records as unknown as RecordTable,
    objectives: objectives as unknown as ObjectiveTable,
    profileRecords,
    characterRecords,
  } satisfies SealDetailInput;
}

function triumph(detail: ReturnType<typeof buildSealDetail>, hash: number): TriumphView {
  const t = detail?.triumphs.find((x) => x.hash === hash);
  if (!t) throw new Error(`Triumph ${hash} not in detail`);
  return t;
}

describe('buildSealDetail', () => {
  it("lists every one of the Seal's Triumphs with name, description and icon", () => {
    const detail = buildSealDetail(input({}), BEYOND_LIGHT)!;

    expect(detail.seal.name).toBe('Beyond Light');
    expect(detail.triumphs).toHaveLength(11);
    const saboteur = triumph(detail, MASTERFUL_SABOTEUR);
    expect(saboteur.name).toBe('Masterful Saboteur');
    expect(saboteur.description).not.toBe('');
    expect(saboteur.icon).toMatch(/^\/common\/destiny2_content\/icons\//);
  });

  it('returns nothing for a Retired Seal or unknown hash', () => {
    expect(buildSealDetail(input({}), HERETIC_LEGACY)).toBeUndefined();
    expect(buildSealDetail(input({}), 12345)).toBeUndefined();
  });

  it('lists each named Objective with its own state', () => {
    const detail = buildSealDetail(
      input({
        [TRAINING_COMPLETE]: {
          state: incomplete,
          objectives: [
            { objectiveHash: 4030109666, progress: 2, completionValue: 1, complete: true },
            { objectiveHash: 4030109667, progress: 0, completionValue: 1, complete: false },
            { objectiveHash: 4030109664, progress: 1, completionValue: 1, complete: true },
          ],
        },
      }),
      BEYOND_LIGHT,
    );

    const t = triumph(detail, TRAINING_COMPLETE);
    expect(t.complete).toBe(false);
    expect(t.breakdown).toEqual({
      kind: 'objectives',
      objectives: [
        // Bungie reports 2 of 1 here; progress is capped at the target.
        { hash: 4030109666, label: 'Simulation: Safeguard', progress: 1, completionValue: 1, complete: true },
        { hash: 4030109667, label: 'Simulation: Survival', progress: 0, completionValue: 1, complete: false },
        { hash: 4030109664, label: 'Simulation: Agility', progress: 1, completionValue: 1, complete: true },
      ],
    });
  });

  it('shows a counter-only Triumph as current and target progress', () => {
    const detail = buildSealDetail(
      input({
        [MASTERFUL_SABOTEUR]: {
          state: incomplete,
          objectives: [{ objectiveHash: 10279812, progress: 3, completionValue: 7, complete: false }],
        },
      }),
      BEYOND_LIGHT,
    );

    expect(triumph(detail, MASTERFUL_SABOTEUR).breakdown).toEqual({
      kind: 'counter',
      counter: { hash: 10279812, label: 'Tier III', progress: 3, completionValue: 7, complete: false },
    });
  });

  it("shows a tiered Triumph as one counter against its final stage's target", () => {
    const stage = (objectiveHash: number, completionValue: number) => ({
      objectiveHash,
      progress: 16,
      completionValue,
      complete: 16 >= completionValue,
    });
    const detail = buildSealDetail(
      input({
        [FALLEN_BRIG_BRIGADE]: {
          state: incomplete | RecordState.RewardUnavailable,
          intervalObjectives: [stage(1694576579, 10), stage(1694576578, 15), stage(1694576577, 25), stage(1694576576, 50)],
        },
      }),
      BEYOND_LIGHT,
    );

    const t = triumph(detail, FALLEN_BRIG_BRIGADE);
    expect(t.complete).toBe(false);
    expect(t.breakdown).toEqual({
      kind: 'counter',
      counter: { hash: 1694576576, label: 'Fallen Brigs defeated', progress: 16, completionValue: 50, complete: false },
    });
  });

  it('counts a tiered Triumph complete once its final stage is, whatever the state flags say', () => {
    const BORN_IN_DARKNESS = 2379995968; // stages 1..8 of one count
    const stageHashes = (records as unknown as RecordTable)[BORN_IN_DARKNESS].intervalInfo!.intervalObjectives.map(
      (i) => i.intervalObjectiveHash,
    );
    // Real state from a live profile: every stage done and redeemed, yet ObjectiveNotCompleted is set.
    const liveState =
      RecordState.CanEquipTitle | RecordState.ObjectiveNotCompleted | RecordState.RewardUnavailable | complete;
    const detail = buildSealDetail(
      input({
        [BORN_IN_DARKNESS]: {
          state: liveState,
          intervalObjectives: stageHashes.map((h, i) => ({
            objectiveHash: h,
            progress: i + 1,
            completionValue: i + 1,
            complete: true,
          })),
        },
      }),
      BEYOND_LIGHT,
    )!;

    expect(triumph(detail, BORN_IN_DARKNESS).complete).toBe(true);
    expect(detail.seal.completedTriumphs).toBe(1);
  });

  it('shows no progress for a Triumph with no record data', () => {
    const t = triumph(buildSealDetail(input({}), BEYOND_LIGHT), MASTERFUL_SABOTEUR);

    expect(t.complete).toBe(false);
    expect(t.breakdown).toMatchObject({ kind: 'counter', counter: { progress: 0, completionValue: 7 } });
  });

  it('leaves out Invisible Triumphs, from the list and from the fallback count', () => {
    // Live state for a past season's Triumph: Invisible | ObjectiveNotCompleted (20).
    const detail = buildSealDetail(
      input({ [MASTERFUL_SABOTEUR]: { state: RecordState.Invisible | incomplete }, [TRAINING_COMPLETE]: { state: complete } }),
      BEYOND_LIGHT,
    )!;

    expect(detail.triumphs.map((t) => t.hash)).not.toContain(MASTERFUL_SABOTEUR);
    expect(detail.triumphs).toHaveLength(10);
    expect(detail.seal.triumphsNeeded).toBe(10);
    expect(detail.seal.completedTriumphs).toBe(1);
  });

  describe('Secret Triumphs', () => {
    it('shows the real name and description, marked secret, while the game hides it', () => {
      // Live state for an undiscovered secret: Obscured | ObjectiveNotCompleted (12).
      const detail = buildSealDetail(
        input({ [MASTERFUL_SABOTEUR]: { state: RecordState.Obscured | incomplete } }),
        BEYOND_LIGHT,
      );

      const t = triumph(detail, MASTERFUL_SABOTEUR);
      expect(t.secret).toBe(true);
      expect(t.name).toBe('Masterful Saboteur');
      expect(t.description).toBe(
        (records as unknown as RecordTable)[MASTERFUL_SABOTEUR].displayProperties.description,
      );
    });

    it('is not marked secret once discovered', () => {
      const t = triumph(buildSealDetail(input({ [MASTERFUL_SABOTEUR]: { state: incomplete } }), BEYOND_LIGHT), MASTERFUL_SABOTEUR);

      expect(t.secret).toBe(false);
    });
  });

  describe('per-character Triumphs', () => {
    const AUGMENTS = [2181119074, 2181119075, 2181119072, 2181119073, 2181119078, 2181119079, 2181119076, 2181119077];
    /** Augmented Obsession state with the augments at these indexes done. */
    const augmentsDone = (...done: number[]) => ({
      state: done.length === AUGMENTS.length ? complete : incomplete,
      objectives: AUGMENTS.map((h, i) => ({
        objectiveHash: h,
        progress: done.includes(i) ? 1 : 0,
        completionValue: 1,
        complete: done.includes(i),
      })),
    });
    const characters = { hunterId: { classType: 1 }, titanId: { classType: 0 }, warlockId: { classType: 2 } };
    const detailWith = (perCharacter: Record<string, ReturnType<typeof augmentsDone>>) =>
      buildSealDetail(
        {
          ...input(
            {},
            Object.fromEntries(
              Object.entries(perCharacter).map(([id, state]) => [id, { records: { [AUGMENTED_OBSESSION]: state } }]),
            ),
          ),
          characters,
        },
        BEYOND_LIGHT,
      );
    const doneLabels = (t: TriumphView) =>
      t.breakdown.kind === 'objectives' ? t.breakdown.objectives.filter((o) => o.complete).map((o) => o.label) : [];

    it('shows the single character furthest along, labelled with their class', () => {
      // Different characters are ahead on different augments; the Titan has the most.
      const t = triumph(
        detailWith({
          hunterId: augmentsDone(0, 1, 2),
          titanId: augmentsDone(3, 4, 5, 6, 7),
          warlockId: augmentsDone(0),
        }),
        AUGMENTED_OBSESSION,
      );

      expect(t.complete).toBe(false);
      expect(t.character).toEqual({ characterId: 'titanId', className: 'Titan' });
      // Only the Titan's augments (positions 3–7): progress isn't merged across characters.
      const donePositions =
        t.breakdown.kind === 'objectives'
          ? t.breakdown.objectives.flatMap((o, i) => (o.complete ? [i] : []))
          : [];
      expect(donePositions).toEqual([3, 4, 5, 6, 7]);
      expect(doneLabels(t)).toHaveLength(5);
    });

    it('counts the Triumph complete, and shows that character, when any one character has finished it', () => {
      const detail = detailWith({ hunterId: augmentsDone(0, 1, 2, 3, 4, 5, 6), warlockId: augmentsDone(0, 1, 2, 3, 4, 5, 6, 7) });
      const t = triumph(detail, AUGMENTED_OBSESSION);

      expect(t.complete).toBe(true);
      expect(t.character).toEqual({ characterId: 'warlockId', className: 'Warlock' });
      expect(detail!.seal.completedTriumphs).toBe(1);
    });

    it('keeps the first character on a tie', () => {
      const t = triumph(detailWith({ hunterId: augmentsDone(0, 1), titanId: augmentsDone(6, 7) }), AUGMENTED_OBSESSION);

      expect(t.character?.className).toBe('Hunter');
    });

    it('has no character label for profile-wide Triumphs', () => {
      const t = triumph(buildSealDetail(input({ [MASTERFUL_SABOTEUR]: { state: incomplete } }), BEYOND_LIGHT), MASTERFUL_SABOTEUR);

      expect(t.character).toBeUndefined();
    });
  });

  it('lists incomplete Triumphs before completed ones, otherwise in Bungie order', () => {
    const beyondLightOrder = (presentationNodes as unknown as PresentationNodeTable)[BEYOND_LIGHT].children.records.map(
      (r) => r.recordHash,
    );
    const completed = new Set([beyondLightOrder[0], beyondLightOrder[5]]);
    const profile: RecordComponentMap = Object.fromEntries(
      beyondLightOrder.map((h) => [h, { state: completed.has(h) ? complete : incomplete }]),
    );

    const order = buildSealDetail(input(profile), BEYOND_LIGHT)!.triumphs.map((t) => t.hash);

    expect(order).toEqual([
      ...beyondLightOrder.filter((h) => !completed.has(h)),
      beyondLightOrder[0],
      beyondLightOrder[5],
    ]);
  });
});
