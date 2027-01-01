// Puts a training plan together from body parts, days and time.
import { BODY_PARTS, type Choice, choices, isSkill, PART_GROUPS, trains } from './catalog';
import type { BodyPart, Day, Exercise, PlanItem, Targets } from './types';

export const DURATIONS = [30, 45, 60, 90];

/** Changing the station and the first, lighter try */
const SETUP_SECONDS = 60;
const REP_SECONDS = 3.5;
/** More work for one part in one workout adds little. */
const PER_PART = 2;
const PER_GROUP = 4;
const PER_WORKOUT = 12;
/** What people mean first by the name of a group. Counts more than its other parts. */
const LEADING: BodyPart[] = ['midChest', 'lats', 'biceps', 'tricepsLong', 'sideDelt', 'upperTraps', 'upperAbs', 'gluteMax', 'vasti', 'upperCalf'];

export function seconds({ exercise, targets, restSeconds }: PlanItem): number {
  const set = ((targets.min + targets.max) / 2) * (exercise.unit === 'reps' ? REP_SECONDS : 1);
  return SETUP_SECONDS + targets.sets * set + (targets.sets - 1) * restSeconds + restSeconds;
}
export const minutes = (items: PlanItem[]) => Math.round(items.reduce((sum, i) => sum + seconds(i), 0) / 60);

/** The selected parts, those of one group together, in the order of the body. */
export function units(selected: BodyPart[]): BodyPart[][] {
  const seen = new Set<BodyPart>();
  return BODY_PARTS.flatMap(({ key }) => {
    if (seen.has(key)) return [];
    const parts = (PART_GROUPS.find((g) => g.parts.includes(key))?.parts ?? [key]).filter((k) => selected.includes(k));
    parts.forEach((k) => seen.add(k));
    return parts.length ? [parts] : [];
  });
}

const PUSH: BodyPart[] = ['frontDelt', 'sideDelt', 'rearDelt', 'upperChest', 'midChest', 'lowerChest', 'tricepsLong', 'tricepsLateral'];
const PULL: BodyPart[] = ['neckMuscles', 'upperTraps', 'midBack', 'lats', 'lowerBack', 'biceps', 'brachialis', 'forearmInner', 'forearmOuter'];
const FRONT_LEGS: BodyPart[] = ['rectusFemoris', 'vasti', 'adductors', 'upperAbs', 'lowerAbs', 'obliques'];

export type Split = 'both' | 'split';
export type Assignment = Record<Day, BodyPart[]>;

/**
 * Everything on every day, or divided: upper and lower body for two or four days,
 * pushing, pulling and legs for three or six, both ways together for five.
 */
export function assign(selected: BodyPart[], split: Split, days: Day[]): Assignment {
  const all = split === 'both' || days.length === 1;
  const two = halves(selected);
  const three = [PUSH.filter((k) => selected.includes(k)), PULL.filter((k) => selected.includes(k)), selected.filter((k) => !isUpper(k))];
  const turns = all ? [selected]
    : [2, 4].includes(days.length) || three.some((t) => !t.length) ? two
      : days.length === 5 ? [...three, ...two] : three;
  return Object.fromEntries(days.map((day, i) => [day, turns[i % turns.length]]));
}

const isUpper = (k: BodyPart) => PUSH.includes(k) || PULL.includes(k);

/** Upper and lower body. With only one of them, that half is divided further. */
function halves(selected: BodyPart[]): BodyPart[][] {
  const upper = isUpper;
  const mixed = selected.some(upper) && !selected.every(upper);
  const first = (k: BodyPart) => (mixed ? upper(k) : PUSH.includes(k) || FRONT_LEGS.includes(k));
  const parts = [selected.filter(first), selected.filter((k) => !first(k))];
  // One kind of part alone cannot be divided that way.
  return parts.every((h) => h.length) ? parts : [selected];
}

/** An exercise in a plan that is being made, with the selected parts it is there for. */
export interface Slot { item: PlanItem; parts: BodyPart[] }
/** After a swap, an exercise may train only some of the parts of its place. */
export const partsOf = ({ item, parts }: Slot) => trains(item.exercise).main.filter((k) => parts.includes(k));
/** Days without parts have no draft. */
export type DraftPlan = Record<Day, Draft | null>;
export interface Draft { slots: Slot[]; left: BodyPart[] }
const missed = (selected: BodyPart[], slots: Slot[]) => {
  const trained = new Set(slots.flatMap(partsOf));
  return selected.filter((k) => !trained.has(k));
};

type Pool = (Choice & { item: PlanItem; familiar: boolean })[];
export interface Source {
  stored: Exercise[];
  itemOf: (exercise: Exercise) => PlanItem;
  /** Exercises with entries are preferred, so that progress stays visible. */
  familiar: (id: string) => boolean;
  /** Only exercises without equipment. */
  freeOnly?: boolean;
}

const LAST: BodyPart[] = ['upperAbs', 'lowerAbs', 'obliques', 'forearmInner', 'forearmOuter', 'neckMuscles'];

function fill(selected: BodyPart[], limit: number, pool: Pool, avoid: Set<string>, owed: BodyPart[], maxSets: number): Draft {
  const groups = units(selected);
  // Every group counts the same, however many parts it has.
  const weight = new Map(groups.flatMap((g) => g.map((k) => [k, (LEADING.includes(k) ? 3 : 1) / g.length] as const)));
  const done = new Map<BodyPart, number>(selected.map((k) => [k, 0]));
  const used = new Set<string>();
  const slots: Slot[] = [];
  let time = 0;

  for (let round = 1; round <= PER_PART; round++) {
    for (;;) {
      let best: { slot: Slot; score: number; also: BodyPart[] } | null = null;
      for (const c of pool) {
        const parts = c.main.filter((k) => done.has(k));
        if (used.has(c.exercise.id) || !parts.length || parts.every((k) => done.get(k)! >= round)) continue;
        const own = groups.filter((g) => g.some((k) => parts.includes(k)));
        if (own.every((g) => slots.filter((s) => s.parts.some((k) => g.includes(k))).length >= PER_GROUP)) continue;
        const targets: Targets = { ...c.item.targets, sets: Math.min(maxSets, c.item.targets.sets) };
        const item = { ...c.item, targets };
        if (time + seconds(item) > limit * 60) continue;
        const gain = (k: BodyPart, amount: number) => Math.max(0, Math.min(amount, round - done.get(k)!)) * weight.get(k)!;
        const also = c.also.filter((k) => done.has(k));
        // The first exercise of a group should be for the part that people mean by its name.
        const fresh = own.filter((g) => !slots.some((s) => s.parts.some((k) => g.includes(k))))
          .map((g) => (g.every((k) => !LEADING.includes(k)) || g.some((k) => LEADING.includes(k) && parts.includes(k)) ? 1 : 0));
        const score = parts.reduce((s, k) => s + gain(k, 1), 0) + also.reduce((s, k) => s + gain(k, 0.4), 0)
          + (fresh.length ? Math.min(...fresh) : 0) + 0.5 * parts.filter((k) => owed.includes(k) && !done.get(k)).length - 0.25 * (c.main.length - parts.length) + (c.familiar ? 0.2 : 0) - (avoid.has(c.exercise.id) ? 0.6 : 0);
        if (!best || score > best.score) best = { slot: { item, parts }, score, also };
      }
      if (!best || slots.length >= PER_WORKOUT) break;
      slots.push(best.slot);
      used.add(best.slot.item.exercise.id);
      time += seconds(best.slot.item);
      best.slot.parts.forEach((k) => done.set(k, done.get(k)! + 1));
      best.also.forEach((k) => done.set(k, done.get(k)! + 0.4));
    }
  }
  const late = (s: Slot) => (s.parts.every((k) => LAST.includes(k)) ? 1 : 0);
  return {
    // Heavy exercises with long rests come while the body is fresh.
    slots: slots.sort((a, b) => late(a) - late(b) || b.item.restSeconds - a.item.restSeconds),
    left: missed(selected, slots),
  };
}

const poolOf = ({ stored, itemOf, familiar, freeOnly }: Source): Pool =>
  choices([], stored, freeOnly).main.map((c) => ({ ...c, item: itemOf(c.exercise), familiar: familiar(c.exercise.id) }))
    .filter((c) => c.familiar || !isSkill(c.exercise.id));

/** Days without parts get no draft. */
export function draftPlan(days: Assignment, limit: number, source: Source): DraftPlan {
  const pool = poolOf(source);
  const avoid = new Set<string>();
  let owed: BodyPart[] = [];
  const make = (day: Day): Draft | null => {
    if (!days[day].length) return null;
    const groupsLeft = (d: Draft) => units(days[day]).filter((g) => g.every((k) => d.left.includes(k))).length;
    const full = fill(days[day], limit, pool, avoid, owed, 10);
    // When the time does not reach every group, fewer sets make room.
    const short = groupsLeft(full) ? fill(days[day], limit, pool, avoid, owed, 2) : full;
    const draft = groupsLeft(short) < groupsLeft(full) ? short : full;
    draft.slots.forEach((s) => avoid.add(s.item.exercise.id));
    owed = draft.left;
    return draft;
  };
  return Object.fromEntries(Object.keys(days).map((day) => [day, make(day)]));
}

/** Selected parts that no day of the plan trains most. */
export const notTrained = (days: Assignment, plan: DraftPlan): BodyPart[] =>
  missed([...new Set(Object.values(days).flat())], Object.values(plan).flatMap((d) => d?.slots ?? []));

/** The next exercise for the same parts that the workout does not have yet, or null. */
export function another(slots: Slot[], at: number, source: Source): Slot | null {
  const { item, parts } = slots[at];
  const taken = new Set(slots.filter((_, i) => i !== at).map((s) => s.item.exercise.id));
  const list = choices(parts, source.stored, source.freeOnly).main.map((c) => c.exercise).filter((e) => !taken.has(e.id));
  const next = list[(list.findIndex((e) => e.id === item.exercise.id) + 1) % list.length];
  if (!next || next.id === item.exercise.id) return null;
  const fresh = source.itemOf(next);
  return { parts, item: { ...fresh, targets: { ...fresh.targets, sets: Math.min(fresh.targets.sets, Math.max(2, item.targets.sets)) } } };
}
