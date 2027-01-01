import { CATALOG, catalogExercise } from './catalog';
import type { PlanItem } from './types';

/** The training plan the web app started with, under the same permanent IDs. */
export const defaultPlan = (day: 'A' | 'B'): PlanItem[] =>
  [1, 2, 3, 4, 5, 6, 7].map((n) => {
    const id = `${day}${n}`;
    const { targets, restSeconds } = CATALOG[id];
    return { exercise: catalogExercise(id), targets: { ...targets }, restSeconds };
  });
