/** Key of a unit, a letter. It is part of workout IDs and never changes, unlike the name. */
export type Day = string;

/** A unit ("Einheit" in the app): a set of exercises that can be used on any number of weekdays, or whenever it is its turn. */
export interface TrainingDay {
  key: Day;
  name: string;
  /** In order, from 1, Monday, to 7, Sunday. Units may share weekdays. Empty: no fixed days. */
  weekdays: number[];
}
export type Unit = 'reps' | 'seconds';

export type BodyPart =
  | 'neckMuscles' | 'upperTraps' | 'frontDelt' | 'sideDelt' | 'rearDelt' | 'upperChest' | 'midChest' | 'lowerChest'
  | 'midBack' | 'lats' | 'lowerBack' | 'biceps' | 'brachialis' | 'tricepsLong' | 'tricepsLateral' | 'forearmInner' | 'forearmOuter'
  | 'upperAbs' | 'lowerAbs' | 'obliques' | 'gluteMax' | 'gluteSide' | 'rectusFemoris' | 'vasti' | 'adductors' | 'hamstrings'
  | 'upperCalf' | 'lowerCalf';

export interface Exercise {
  id: string;
  name: string;
  unit: Unit;
  cue: string;
  imageKey: string | null;
  /** Only for own exercises. See `trains` in catalog.ts. */
  parts: BodyPart[] | null;
  /** Weight to start with. It counts until a workout later than `after`, the last one when it was set. */
  defaultWeight?: { kg: number; after: string };
}

export interface Targets {
  sets: number;
  min: number;
  max: number;
}

export interface PlanItem {
  exercise: Exercise;
  targets: Targets;
  restSeconds: number;
}

export interface LoggedSet {
  /** 0-based position within the exercise. */
  index: number;
  weightKg: number | null;
  /** Reps or seconds, depending on the exercise's unit. */
  value: number | null;
}

/** One exercise of a workout with the sets logged so far, ordered by index. */
export interface SessionItem extends PlanItem {
  sets: LoggedSet[];
}

export interface Session {
  date: string;
  day: Day;
  note: string;
  items: SessionItem[];
}

export interface WorkoutSummary {
  id: string;
  date: string;
  day: Day;
  setCount: number;
}
