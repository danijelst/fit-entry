// What to aim for in the next workout. First more reps, then more weight.
// ACSM position stand 2009: 2 to 10 % more load once the reps are above the target (https://pubmed.ncbi.nlm.nih.gov/19204579/).
import { daysBetween } from './dates';
import { formatNumber, unitLabel } from './format';
import { estimatedMax } from './stats';
import { allAtTop, MAX_VALUE, MAX_WEIGHT, prefill, setAt } from './training';
import type { LoggedSet, PlanItem, SessionItem } from './types';

export interface Suggestion {
  kind: 'default' | 'weight' | 'more' | 'same' | 'less';
  /** One per planned set. */
  sets: LoggedSet[];
  reason: string;
}
export interface PastWorkout { date: string; sets: LoggedSet[] }

const LONG_BREAK_DAYS = 21;

/** About 5 %, in steps that plates and dumbbells allow. */
export function weightStep(kg: number): number {
  return kg < 25 ? 1 : Math.max(2.5, Math.round((kg * 0.05) / 2.5) * 2.5);
}
const lighter = (kg: number) => {
  const step = kg < 25 ? 0.5 : 2.5;
  return Math.max(step, Math.min(kg - step, Math.round((kg * 0.9) / step) * step));
};

/** `past` holds the last workouts with the exercise, newest first. Without any there is only the default weight to go by. */
export function suggest({ exercise: { unit, defaultWeight }, targets }: PlanItem, past: PastWorkout[], today: string): Suggestion | null {
  const last = past[0];
  // The default weight counts until the next workout, then the progression goes on from there.
  if (defaultWeight && (!last || last.date <= defaultWeight.after) && !last?.sets.some((s) => s.weightKg === defaultWeight.kg))
    return {
      kind: 'default',
      sets: Array.from({ length: targets.sets }, (_, index) => ({ index, weightKg: defaultWeight.kg, value: targets.min })),
      reason: 'Start mit deinem Standardgewicht.',
    };
  if (!last?.sets.length) return null;
  // The same number of sets as planned. Missing ones follow the set before.
  const base = Array.from({ length: targets.sets }, (_, index): LoggedSet => {
    const s = setAt(last, index) ?? last.sets.filter((x) => x.index < index).pop() ?? last.sets[0];
    return { index, weightKg: s.weightKg, value: s.value ?? targets.min };
  });
  const seconds = unit === 'seconds';
  const loaded = base.every((s) => (s.weightKg ?? 0) > 0);

  if (daysBetween(last.date, today) > LONG_BREAK_DAYS)
    return { kind: 'same', sets: base, reason: 'Nach der längeren Pause gleich einsteigen wie beim letzten Mal.' };

  if (allAtTop(last.sets, targets)) {
    if (!loaded) {
      const plus = seconds ? 5 : 1;
      return {
        kind: 'more', sets: base.map((s) => ({ ...s, value: Math.min(MAX_VALUE, s.value! + plus) })),
        reason: `Das obere Ziel ist geschafft. ${plus} ${unitLabel(unit)} mehr pro Satz oder eine schwerere Variante.`,
      };
    }
    const sets = base.map((s) => {
      const weightKg = Math.min(MAX_WEIGHT, s.weightKg! + weightStep(s.weightKg!));
      // As many reps as the last set lets expect with the new weight, after Epley.
      const reps = Math.floor(30 * (estimatedMax(s.weightKg!, s.value!) / weightKg - 1));
      return { ...s, weightKg, value: seconds ? targets.min : Math.max(targets.min, Math.min(targets.max, reps)) };
    });
    const plus = sets[0].weightKg! - base[0].weightKg!;
    return { kind: 'weight', sets, reason: `Alle Sätze waren am oberen Ziel, darum ${formatNumber(Math.round(plus * 100) / 100)} kg mehr.` };
  }

  const tooHeavy = (w: PastWorkout) => w.sets.filter((s) => (s.value ?? 0) < targets.min).length * 2 > w.sets.length;
  const top = (w: PastWorkout) => Math.max(...w.sets.map((s) => s.weightKg ?? 0));
  if (loaded && past[1] && tooHeavy(last) && tooHeavy(past[1]) && top(last) >= top(past[1])) {
    const sets = base.map((s) => ({ ...s, weightKg: lighter(s.weightKg!), value: Math.max(targets.min, s.value!) }));
    if (sets.every((s, i) => s.weightKg < base[i].weightKg!))
      return { kind: 'less', sets, reason: 'Zweimal unter dem Ziel. Mit etwa 10 % weniger Gewicht wieder aufbauen.' };
  }

  // One small step: the weakest set gets better.
  const weakest = base.reduce((a, b) => (b.value! < a.value! ? b : a));
  if (weakest.value! >= targets.max)
    return { kind: 'same', sets: base, reason: 'Zuerst alle geplanten Sätze schaffen, danach steigern.' };
  const plus = seconds ? 5 : 1;
  return {
    kind: 'more',
    sets: base.map((s) => (s === weakest ? { ...s, value: Math.min(targets.max, s.value! + plus) } : s)),
    reason: seconds ? `${loaded ? 'Gleiches Gewicht, bis' : 'Bis'} zu 5 Sekunden mehr in Satz ${weakest.index + 1}.` : `${loaded ? 'Gleiches Gewicht, eine' : 'Eine'} Wiederholung mehr in Satz ${weakest.index + 1}.`,
  };
}

/** Start values for a set. The suggestion counts until the user does something else today. */
export function startValues(item: SessionItem, index: number, suggestion: Suggestion | null, previous: LoggedSet[] | null): Pick<LoggedSet, 'weightKg' | 'value'> {
  const planned = suggestion?.sets[index];
  if (!planned) return prefill(item, index, previous);
  const before = item.sets.filter((s) => s.index < index).pop();
  const expected = before && suggestion.sets[before.index];
  if (before && before.weightKg !== expected?.weightKg)
    return { weightKg: before.weightKg, value: before.value ?? planned.value };
  return { weightKg: planned.weightKg, value: planned.value };
}
