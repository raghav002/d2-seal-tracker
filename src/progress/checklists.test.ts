import { describe, expect, it } from 'vitest';
import checklistFixture from './__fixtures__/checklists.json';
import presentationNodes from './__fixtures__/presentationNodes.json';
import records from './__fixtures__/records.json';
import objectives from './__fixtures__/objectives.json';
import {
  RecordState,
  type ChecklistStateMap,
  type ChecklistTable,
  type ObjectiveTable,
  type PresentationNodeTable,
  type RecordTable,
} from '../bungie/types';
import { buildChecklistGroups, buildChecklists, checklistsAvailable, type ChecklistInput } from './checklists';
import { buildSealDetail, checkProgressAvailability, type SealDetailInput } from './sealProgress';

const JADE_RABBITS = 1912364094; // per-character
const PENGUIN_SOUVENIRS = 817948795; // profile-wide
const BEYOND_LIGHT = 79180995;
const REUNITING_THE_EVENTIDE_ROOKERY = 3725180136; // counter-only: "Penguins placed" 0/9

const checklists = checklistFixture as unknown as ChecklistTable;
const entries = (hash: number) => checklists[hash].entries.map((e) => e.hash);
/** State with the entries at these positions found. */
const foundAt = (hash: number, ...positions: number[]) =>
  Object.fromEntries(entries(hash).map((e, i) => [e, positions.includes(i)]));
const characters = { titanId: { classType: 0 }, hunterId: { classType: 1 }, warlockId: { classType: 2 } };

function input(overrides: Partial<ChecklistInput> = {}): ChecklistInput {
  return {
    checklists,
    profileChecklists: { [PENGUIN_SOUVENIRS]: foundAt(PENGUIN_SOUVENIRS, 0, 1, 2) },
    characterChecklists: {
      titanId: { [JADE_RABBITS]: foundAt(JADE_RABBITS, 2, 4, 6, 8) },
      hunterId: { [JADE_RABBITS]: foundAt(JADE_RABBITS) },
      warlockId: { [JADE_RABBITS]: foundAt(JADE_RABBITS, 0) },
    },
    characters,
    ...overrides,
  };
}

const view = (i: ChecklistInput, hash: number) => buildChecklists(i).find((c) => c.hash === hash)!;

describe('buildChecklists', () => {
  it('lists a profile-wide checklist with each entry found or not', () => {
    const penguins = view(input(), PENGUIN_SOUVENIRS);

    expect(penguins.name).toBe('Penguin Souvenirs');
    expect(penguins).toMatchObject({ found: 3, total: 9, complete: false });
    expect(penguins.entries.map((e) => e.found)).toEqual([true, true, true, false, false, false, false, false, false]);
    expect(penguins.character).toBeUndefined();
  });

  it('shows the character with the most found for a per-character checklist, labelled with their class', () => {
    const rabbits = view(input(), JADE_RABBITS);

    expect(rabbits.character).toEqual({ characterId: 'titanId', className: 'Titan' });
    expect(rabbits.found).toBe(4);
    expect(rabbits.entries.filter((e) => e.found).map((e) => e.name)).toEqual([
      'Rabbit #3',
      'Rabbit #5',
      'Rabbit #7',
      'Rabbit #9',
    ]);
  });

  it('keeps the first character on a tie', () => {
    const rabbits = view(
      input({
        characterChecklists: {
          hunterId: { [JADE_RABBITS]: foundAt(JADE_RABBITS, 0) },
          warlockId: { [JADE_RABBITS]: foundAt(JADE_RABBITS, 5) },
        },
      }),
      JADE_RABBITS,
    );

    expect(rabbits.character?.className).toBe('Hunter');
  });

  it('sorts finished checklists last', () => {
    const all = entries(PENGUIN_SOUVENIRS).map((_, i) => i);
    const list = buildChecklists(input({ profileChecklists: { [PENGUIN_SOUVENIRS]: foundAt(PENGUIN_SOUVENIRS, ...all) } }));

    expect(list.map((c) => c.hash)).toEqual([JADE_RABBITS, PENGUIN_SOUVENIRS]);
    expect(list.at(-1)!.complete).toBe(true);
  });

  it('leaves out checklists the profile returned no state for', () => {
    expect(buildChecklists(input({ characterChecklists: {} })).map((c) => c.hash)).toEqual([PENGUIN_SOUVENIRS]);
  });

  it('reports checklists as unavailable when the profile returned no checklist data', () => {
    expect(checklistsAvailable(input({ profileChecklists: undefined }))).toBe(false);
    expect(checklistsAvailable(input())).toBe(true);
  });
});

describe('buildChecklistGroups', () => {
  const penguinEntries = entries(PENGUIN_SOUVENIRS);
  const destinations = {
    ...Object.fromEntries(entries(JADE_RABBITS).map((e) => [e, 'The Moon'])),
    ...Object.fromEntries(penguinEntries.map((e) => [e, 'Europa'])),
  };

  it('groups checklists by destination, with found / total per destination', () => {
    const groups = buildChecklistGroups(input(), destinations);

    expect(groups.map((g) => g.destination)).toEqual(['Europa', 'The Moon']);
    expect(groups.find((g) => g.destination === 'The Moon')).toMatchObject({ found: 4, total: 9, complete: false });
    expect(groups.find((g) => g.destination === 'Europa')!.checklists.map((c) => c.name)).toEqual(['Penguin Souvenirs']);
  });

  it('splits a checklist spanning several destinations, keeping each part its own entries', () => {
    // Like Region Chests: the first 3 penguins in one place, the rest in another.
    const split = { ...destinations, ...Object.fromEntries(penguinEntries.slice(0, 3).map((e) => [e, 'Neomuna'])) };
    const groups = buildChecklistGroups(input(), split);

    const neomuna = groups.find((g) => g.destination === 'Neomuna')!;
    const europa = groups.find((g) => g.destination === 'Europa')!;
    expect(neomuna.checklists[0]).toMatchObject({ name: 'Penguin Souvenirs', found: 3, total: 3, complete: true });
    expect(europa.checklists[0]).toMatchObject({ name: 'Penguin Souvenirs', found: 0, total: 6, complete: false });
  });

  it('puts finished destinations last and entries with no known destination under "Other", after the rest', () => {
    const allPenguins = penguinEntries.map((_, i) => i);
    const groups = buildChecklistGroups(
      input({ profileChecklists: { [PENGUIN_SOUVENIRS]: foundAt(PENGUIN_SOUVENIRS, ...allPenguins) } }),
      Object.fromEntries(penguinEntries.map((e) => [e, 'Europa'])), // rabbits unmapped
    );

    expect(groups.map((g) => [g.destination, g.complete])).toEqual([
      ['Other', false],
      ['Europa', true],
    ]);
  });
});

describe('Seal Triumphs itemised by a checklist', () => {
  const profileChecklists: ChecklistStateMap = { [PENGUIN_SOUVENIRS]: foundAt(PENGUIN_SOUVENIRS, 0, 4) };
  const detailInput = (overrides: Partial<SealDetailInput> = {}): SealDetailInput => ({
    activeSealsRootNodeHash: 616318467,
    presentationNodes: presentationNodes as unknown as PresentationNodeTable,
    records: records as unknown as RecordTable,
    objectives: objectives as unknown as ObjectiveTable,
    profileRecords: { [REUNITING_THE_EVENTIDE_ROOKERY]: { state: RecordState.ObjectiveNotCompleted } },
    characterRecords: {},
    checklists,
    checklistTriumphs: { [REUNITING_THE_EVENTIDE_ROOKERY]: PENGUIN_SOUVENIRS },
    profileChecklists,
    ...overrides,
  });
  const penguinTriumph = (i: SealDetailInput) =>
    buildSealDetail(i, BEYOND_LIGHT)!.triumphs.find((t) => t.hash === REUNITING_THE_EVENTIDE_ROOKERY)!;

  it("lists the checklist's entries instead of a bare count", () => {
    const t = penguinTriumph(detailInput());

    expect(t.breakdown.kind).toBe('checklist');
    if (t.breakdown.kind !== 'checklist') return;
    expect(t.breakdown.checklist).toMatchObject({ name: 'Penguin Souvenirs', found: 2, total: 9 });
    expect(t.breakdown.checklist.entries.filter((e) => e.found)).toHaveLength(2);
    expect(t.complete).toBe(false); // completion still comes from the Triumph's record
  });

  it('falls back to the counter without a mapping entry or checklist state', () => {
    expect(penguinTriumph(detailInput({ checklistTriumphs: {} })).breakdown.kind).toBe('counter');
    expect(penguinTriumph(detailInput({ profileChecklists: {} })).breakdown.kind).toBe('counter');
  });

  it('reports checklists as unavailable for the Seals when the profile returned none', () => {
    expect(checkProgressAvailability(detailInput({ profileChecklists: undefined }))).toEqual({
      available: false,
      missing: ['checklists'],
    });
    expect(checkProgressAvailability(detailInput())).toEqual({ available: true });
  });
});
