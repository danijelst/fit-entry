import { MOTIONS } from '../domain/motion';
import { isIsoDate } from '../domain/dates';
import { defaultRest } from '../domain/catalog';
import { defaultPlan } from '../domain/defaultPlan';
import { MAX_SET_INDEX } from '../domain/training';
import { type Dump, firstDays, type Repository } from './repository';

export const WEB_EXPORT_FORMAT = 'fit-entry-web-export';

/** The file is not usable. The message is German and safe to show. */
export class ImportError extends Error {}

export interface ParsedImport {
  data: Dump;
  workouts: number;
  sets: number;
  firstDate: string | null;
  lastDate: string | null;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const int = (v: unknown, min: number, max: number, fallback: number) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : fallback;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const ID = /^[A-Za-z0-9]+$/;

/** Checks a web app export and maps it to the app's tables. Nothing is dropped silently. */
export function parseWebExport(raw: string, now = new Date()): ParsedImport {
  let file: unknown;
  try {
    file = JSON.parse(raw);
  } catch {
    throw new ImportError('Das ist keine Exportdatei der Web-App.');
  }
  if (!isObj(file) || file.format !== WEB_EXPORT_FORMAT || !Array.isArray(file.workouts))
    throw new ImportError('Das ist keine Exportdatei der Web-App.');
  if (file.version !== 1) throw new ImportError('Diese Exportdatei stammt aus einer neueren Version.');

  const data: Dump = { training_day: firstDays(), exercise: [], plan_entry: [], workout: [], workout_exercise: [], workout_set: [] };
  const targets = new Map<string, { sets: number; min: number; max: number }>();

  const addExercise = (id: string, e: Obj | undefined) => {
    if (targets.has(id)) return;
    const min = int(e?.lo, 1, 999, 8);
    targets.set(id, { sets: int(e?.n, 1, 10, 3), min, max: Math.max(min, int(e?.hi, 1, 999, 12)) });
    data.exercise.push({
      id,
      name: text(e?.name, 60).trim() || 'Frühere Übung',
      unit: e?.u === 's' ? 'seconds' : 'reps',
      cue: text(e?.cue, 300),
      image_key: typeof e?.bild === 'string' && Object.hasOwn(MOTIONS, e.bild) ? e.bild : null,
    });
  };

  const plan = isObj(file.plan) ? file.plan : webDefaultPlan();
  const known = isObj(plan.uebungen) ? plan.uebungen : {};
  const lookup = (id: string) => {
    const e = Object.hasOwn(known, id) ? known[id] : undefined;
    return isObj(e) ? e : undefined;
  };
  for (const id of Object.keys(known)) if (ID.test(id)) addExercise(id, lookup(id));

  const days = isObj(plan.tage) ? plan.tage : {};
  for (const day of ['A', 'B'] as const) {
    const ids = Array.isArray(days[day]) ? (days[day] as unknown[]) : [];
    const valid = [...new Set(ids)].filter((i): i is string => typeof i === 'string' && targets.has(i));
    valid.forEach((id, position) => {
      const t = targets.get(id)!;
      data.plan_entry.push({
        day, position, exercise_id: id,
        target_sets: t.sets, target_min: t.min, target_max: t.max, rest_seconds: defaultRest(id),
      });
    });
  }

  const seen = new Set<string>();
  for (const w of file.workouts as unknown[]) {
    if (!isObj(w) || !isIsoDate(w.datum) || (w.tag !== 'A' && w.tag !== 'B') || !isObj(w.werte))
      throw new ImportError('Ein Training in der Datei ist unlesbar.');
    const id = `${w.datum}-${w.tag}`;
    if (seen.has(id)) throw new ImportError(`Das Training ${id} kommt doppelt vor.`);
    seen.add(id);

    const sets = new Map<string, { exercise: string; index: number; kg: number | null; value: number | null }>();
    for (const [key, v] of Object.entries(w.werte)) {
      const m = /^([A-Za-z0-9]+)_(\d+)_(kg|wdh)$/.exec(key);
      const ok = !!m && Number(m[2]) <= MAX_SET_INDEX && typeof v === 'number' && v >= 0 && (m[3] === 'kg' ? v <= 999.99 : Number.isInteger(v) && v <= 999);
      if (!m || !ok) throw new ImportError(`Das Training ${id} enthält einen unlesbaren Wert.`);
      const slot = `${m[1]}_${m[2]}`;
      const set = sets.get(slot) ?? { exercise: m[1], index: Number(m[2]), kg: null, value: null };
      if (m[3] === 'kg') set.kg = v;
      else set.value = v;
      sets.set(slot, set);
    }
    const note = text(w.notiz, 2000);
    if (!sets.size && !note.trim()) continue;

    data.workout.push({
      id, date: w.datum, day: w.tag, note: note.trim() ? note : '',
      updated_at: typeof w.geaendert === 'string' && !Number.isNaN(Date.parse(w.geaendert)) ? w.geaendert : now.toISOString(),
    });
    const listed = (Array.isArray(w.plan) ? w.plan : []).filter((i): i is string => typeof i === 'string' && ID.test(i));
    const order = [...new Set([...listed, ...[...sets.values()].map((s) => s.exercise)])];
    order.forEach((exercise, position) => {
      addExercise(exercise, lookup(exercise));
      const t = targets.get(exercise)!;
      data.workout_exercise.push({
        workout_id: id, exercise_id: exercise, position,
        target_sets: t.sets, target_min: t.min, target_max: t.max,
      });
    });
    for (const s of sets.values())
      data.workout_set.push({ workout_id: id, exercise_id: s.exercise, set_index: s.index, weight_kg: s.kg, value: s.value });
  }

  const dates = data.workout.map((w) => String(w.date)).sort();
  return {
    data,
    workouts: data.workout.length,
    sets: data.workout_set.length,
    firstDate: dates[0] ?? null,
    lastDate: dates[dates.length - 1] ?? null,
  };
}

/** Writes the import and compares it with the file. Any difference undoes everything. */
export function importWebExport(repo: Repository, parsed: ParsedImport): void {
  const expected = new Map<string, number>(parsed.data.workout.map((w) => [String(w.id), 0]));
  for (const s of parsed.data.workout_set) expected.set(String(s.workout_id), expected.get(String(s.workout_id))! + 1);
  repo.merge(parsed.data, (r) => {
    const stored = new Map(r.history().map((w) => [w.id, w.setCount]));
    const missing = [...expected].filter(([id, n]) => stored.get(id) !== n).map(([id]) => id);
    if (missing.length) throw new ImportError(`Nicht vollständig übernommen: ${missing.join(', ')}. Es wurde nichts geändert.`);
  });
}

/** The web app stores its plan only after the first change. Until then it is the default plan. */
function webDefaultPlan(): Obj {
  const uebungen: Obj = {};
  const tage: Obj = {};
  for (const day of ['A', 'B'] as const) {
    const items = defaultPlan(day);
    tage[day] = items.map((i) => i.exercise.id);
    for (const { exercise: e, targets: t } of items)
      uebungen[e.id] = {
        name: e.name, n: t.sets, lo: t.min, hi: t.max, cue: e.cue, u: e.unit === 'seconds' ? 's' : 'Wdh.', bild: e.imageKey,
      };
  }
  return { uebungen, tage };
}
