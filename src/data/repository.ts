import { BODY_PARTS, FORMER_PARTS } from '../domain/catalog';
import { FIRST_DAYS, readWeekdays } from '../domain/days';
import { defaultPlan } from '../domain/defaultPlan';
import type {
  Day, Exercise, LoggedSet, PlanItem, Session, SessionItem, Targets, TrainingDay, Unit, WorkoutSummary,
} from '../domain/types';
import { nextOpen, suggestDay } from '../domain/training';
import type { SetTime } from '../domain/pulse';
import type { WeekSet } from '../domain/weeks';
import { type Db, type SqlValue, transaction } from './db';

interface ExerciseRow { id: string; name: string; unit: Unit; cue: string; image_key: string | null; parts?: string | null; default_kg?: number | null; default_after?: string | null }
interface TargetRow { target_sets: number; target_min: number; target_max: number }
interface SetRow { exercise_id: string; set_index: number; weight_kg: number | null; value: number | null }
type Row = Record<string, SqlValue>;

export type PlanInput = { exercise: Omit<Exercise, 'id'>; targets: Targets; restSeconds: number };
export type SettingKey = 'app_lock' | 'lock_after_minutes' | 'last_backup_at' | 'health_asked' | 'auto_backup' | 'body' | 'reminder';

/** Rows of one workout, kept in memory to undo its deletion. */
export type WorkoutSnapshot = { workout: Row[]; workout_exercise: Row[]; workout_set: Row[] };
export type PlanSnapshot = { training_day: Row[]; exercise: Row[]; plan_entry: Row[] };

export const TABLES = ['training_day', 'exercise', 'plan_entry', 'workout', 'workout_exercise', 'workout_set'] as const;
export type Dump = Record<(typeof TABLES)[number], Row[]>;

const COLUMNS: Record<(typeof TABLES)[number], string[]> = {
  training_day: ['key', 'name', 'weekdays', 'position'],
  exercise: ['id', 'name', 'unit', 'cue', 'image_key', 'parts', 'default_kg', 'default_after'],
  plan_entry: ['day', 'position', 'exercise_id', 'target_sets', 'target_min', 'target_max', 'rest_seconds'],
  workout: ['id', 'date', 'day', 'note', 'updated_at'],
  workout_exercise: ['workout_id', 'exercise_id', 'position', 'target_sets', 'target_min', 'target_max'],
  workout_set: ['workout_id', 'exercise_id', 'set_index', 'weight_kg', 'value', 'done_at'],
};

const toDay = (r: Row): TrainingDay => ({ key: String(r.key), name: String(r.name), weekdays: readWeekdays(r.weekdays) });
export const firstDays = (): Row[] => FIRST_DAYS.map(({ key, name, weekdays }, position) => ({ key, name, weekdays: weekdays.join(''), position }));

const toParts = (s?: string | null) => {
  const stored = s?.split(',').flatMap((k) => (Object.hasOwn(FORMER_PARTS, k) ? FORMER_PARTS[k] : [k]));
  const parts = BODY_PARTS.map((b) => b.key).filter((k) => stored?.includes(k));
  return parts.length ? parts : null;
};
const toExercise = (r: ExerciseRow): Exercise => ({
  id: r.id, name: r.name, unit: r.unit, cue: r.cue, imageKey: r.image_key, parts: toParts(r.parts),
  ...(r.default_kg != null && { defaultWeight: { kg: r.default_kg, after: r.default_after ?? '' } }),
});
const toTargets = (r: TargetRow): Targets => ({ sets: r.target_sets, min: r.target_min, max: r.target_max });
const toSet = (r: SetRow): LoggedSet => ({ index: r.set_index, weightKg: r.weight_kg, value: r.value });

const newExerciseId = () => `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export class Repository {
  constructor(private db: Db, private now: () => Date = () => new Date()) {}

  /** Puts the default plan into an empty database. */
  seed(): void {
    if (this.db.all('SELECT 1 FROM exercise LIMIT 1').length) return;
    transaction(this.db, () => {
      this.writeDays(FIRST_DAYS);
      for (const day of ['A', 'B'] as const) {
        const items = defaultPlan(day);
        for (const { exercise: e } of items) this.upsertExercise(e);
        this.writePlan(day, items);
      }
    });
  }

  // Settings

  setting(key: SettingKey): string | null {
    return this.db.all<{ value: string }>('SELECT value FROM setting WHERE key = ?', [key])[0]?.value ?? null;
  }

  setSetting(key: SettingKey, value: string): void {
    this.db.run('INSERT INTO setting VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value]);
  }

  // Units, stored as training days

  days(): TrainingDay[] {
    return this.db.all<Row>('SELECT key, name, weekdays FROM training_day WHERE position IS NOT NULL ORDER BY position').map(toDay);
  }

  /** Also knows removed days, as long as they have workouts. */
  dayName(day: Day): string {
    return this.db.all<{ name: string }>('SELECT name FROM training_day WHERE key = ?', [day])[0]?.name ?? `Einheit ${day}`;
  }

  /** Keys that a new day should not take. */
  usedDays(): Day[] {
    return this.db.all<{ key: Day }>('SELECT key FROM training_day').map((d) => d.key);
  }

  /** Changes, adds, removes and orders units. Workouts of removed ones stay. */
  setDays(days: TrainingDay[]): void {
    transaction(this.db, () => this.writeDays(days));
  }

  // Plan

  plan(day: Day): PlanItem[] {
    return this.db
      .all<ExerciseRow & TargetRow & { rest_seconds: number }>(
        `SELECT e.*, p.target_sets, p.target_min, p.target_max, p.rest_seconds
         FROM plan_entry p JOIN exercise e ON e.id = p.exercise_id WHERE p.day = ? ORDER BY p.position`,
        [day],
      )
      .map((r) => ({ exercise: toExercise(r), targets: toTargets(r), restSeconds: r.rest_seconds }));
  }

  exercises(): Exercise[] {
    return this.db.all<ExerciseRow>('SELECT * FROM exercise ORDER BY name').map(toExercise);
  }

  hasSets(exerciseId: string): boolean {
    return this.db.all('SELECT 1 FROM workout_set WHERE exercise_id = ? LIMIT 1', [exerciseId]).length > 0;
  }

  /** Last targets used for an exercise, to prefill the form when it returns to the plan. */
  lastTargets(exerciseId: string): Targets | null {
    const r = this.db.all<TargetRow>(
      `SELECT target_sets, target_min, target_max FROM plan_entry WHERE exercise_id = ?1
       UNION ALL SELECT * FROM (SELECT we.target_sets, we.target_min, we.target_max FROM workout_exercise we
         JOIN workout w ON w.id = we.workout_id WHERE we.exercise_id = ?1 ORDER BY w.date DESC LIMIT 1) LIMIT 1`,
      [exerciseId],
    )[0];
    return r ? toTargets(r) : null;
  }

  /** Weight the next workout starts with, null for none. Setting it again makes it count again. */
  setDefaultWeight(exerciseId: string, kg: number | null): void {
    this.db.run(
      `UPDATE exercise SET default_kg = ?2, default_after = CASE WHEN ?2 IS NOT NULL THEN coalesce(
         (SELECT max(w.date) FROM workout w JOIN workout_set s ON s.workout_id = w.id WHERE s.exercise_id = ?1), '') END
       WHERE id = ?1`,
      [exerciseId, kg],
    );
  }

  /** Adds an exercise, new or an earlier one, at the end or in place of another. History is untouched. */
  putInPlan(day: Day, input: PlanInput, opts: { replaces?: string; existingId?: string } = {}): string {
    const id = opts.existingId ?? newExerciseId();
    transaction(this.db, () => {
      this.upsertExercise(this.keepUnit({ ...input.exercise, id }));
      const items = this.plan(day);
      const item = { exercise: { ...input.exercise, id }, targets: input.targets, restSeconds: input.restSeconds };
      const at = opts.replaces ? items.findIndex((i) => i.exercise.id === opts.replaces) : -1;
      if (at >= 0) items[at] = item;
      else items.push(item);
      this.writePlan(day, items);
    });
    return id;
  }

  /** Replaces the plan of the given days, others stay, and the training days if there are new ones. History is untouched. */
  replacePlan(plan: Record<Day, PlanItem[]>, days?: TrainingDay[]): void {
    transaction(this.db, () => {
      if (days) this.writeDays(days);
      for (const [day, items] of Object.entries(plan)) {
        for (const { exercise } of items) this.upsertExercise(this.keepUnit(exercise));
        this.writePlan(day, items);
      }
    });
  }

  /** Changes an exercise and its targets. ID and logged sets stay. */
  editInPlan(day: Day, exerciseId: string, input: PlanInput): void {
    transaction(this.db, () => {
      this.upsertExercise(this.keepUnit({ ...input.exercise, id: exerciseId }));
      this.db.run(
        `UPDATE plan_entry SET target_sets = ?, target_min = ?, target_max = ?, rest_seconds = ?
         WHERE day = ? AND exercise_id = ?`,
        [input.targets.sets, input.targets.min, input.targets.max, input.restSeconds, day, exerciseId],
      );
    });
  }

  moveInPlan(day: Day, from: number, to: number): void {
    transaction(this.db, () => {
      const items = this.plan(day);
      const [item] = items.splice(from, 1);
      if (!item) return;
      items.splice(to, 0, item);
      this.writePlan(day, items);
    });
  }

  removeFromPlan(day: Day, exerciseId: string): void {
    transaction(this.db, () => this.writePlan(day, this.plan(day).filter((i) => i.exercise.id !== exerciseId)));
  }

  planSnapshot(): PlanSnapshot {
    return { training_day: this.rows('training_day'), exercise: this.rows('exercise'), plan_entry: this.rows('plan_entry') };
  }

  restorePlan(snapshot: PlanSnapshot): void {
    transaction(this.db, () => {
      this.db.run('DELETE FROM plan_entry');
      this.writeDays(
        snapshot.training_day.filter((r) => r.position != null).sort((a, b) => Number(a.position) - Number(b.position)).map(toDay),
      );
      for (const r of snapshot.exercise) {
        this.upsertExercise(toExercise(r as unknown as ExerciseRow));
        this.db.run('UPDATE exercise SET default_kg = ?, default_after = ? WHERE id = ?', [r.default_kg, r.default_after, r.id]);
      }
      this.insert('plan_entry', snapshot.plan_entry);
      // An exercise added by the undone change disappears unless it was already used.
      const known = new Set(snapshot.exercise.map((r) => r.id));
      for (const { id } of this.exercises())
        if (!known.has(id))
          this.db.run(
            'DELETE FROM exercise WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM workout_exercise WHERE exercise_id = ?1)',
            [id],
          );
    });
  }

  // Workouts

  /**
   * The workout as it should be shown. Past workouts keep their exercises and targets,
   * today's follows the current plan plus anything already logged.
   */
  session(date: string, day: Day, today: string): Session {
    const id = `${date}-${day}`;
    const note = this.db.all<{ note: string }>('SELECT note FROM workout WHERE id = ?', [id])[0]?.note ?? '';
    const logged = this.loggedItems(id);
    const plan = this.plan(day);
    if (date < today && logged.length) {
      const rest = new Map(plan.map((p) => [p.exercise.id, p.restSeconds]));
      return { date, day, note, items: logged.map((i) => ({ ...i, restSeconds: rest.get(i.exercise.id) ?? 0 })) };
    }
    const byId = new Map(logged.map((i) => [i.exercise.id, i]));
    const planned = new Set(plan.map((p) => p.exercise.id));
    const items: SessionItem[] = plan.map((p) => ({ ...p, sets: byId.get(p.exercise.id)?.sets ?? [] }));
    items.push(...logged.filter((i) => i.sets.length && !planned.has(i.exercise.id)));
    return { date, day, note, items };
  }

  /** A set saved on the day of its workout remembers when. Correcting it later does not change that. */
  saveSet(
    date: string, day: Day, today: string, exerciseId: string, set: LoggedSet,
    doneAt: string | null = date === today ? this.now().toISOString() : null,
  ): void {
    transaction(this.db, () => {
      const id = this.touchWorkout(date, day, today);
      const known = this.db.all('SELECT 1 FROM workout_exercise WHERE workout_id = ? AND exercise_id = ?', [id, exerciseId]);
      if (!known.length) throw new Error('exercise is not part of this workout');
      this.db.run(
        `INSERT INTO workout_set (workout_id, exercise_id, set_index, weight_kg, value, done_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT DO UPDATE SET weight_kg = excluded.weight_kg, value = excluded.value`,
        [id, exerciseId, set.index, set.weightKg, set.value, doneAt],
      );
    });
  }

  /** Returns when the set was done, which an undo needs to bring it back unchanged. */
  clearSet(date: string, day: Day, exerciseId: string, index: number): string | null {
    const id = `${date}-${day}`;
    return transaction(this.db, () => {
      const [old] = this.db.all<{ done_at: string | null }>(
        'SELECT done_at FROM workout_set WHERE workout_id = ? AND exercise_id = ? AND set_index = ?', [id, exerciseId, index],
      );
      this.db.run('DELETE FROM workout_set WHERE workout_id = ? AND exercise_id = ? AND set_index = ?', [id, exerciseId, index]);
      this.db.run('UPDATE workout SET updated_at = ? WHERE id = ?', [this.now().toISOString(), id]);
      this.dropIfEmpty(id);
      return old?.done_at ?? null;
    });
  }

  saveNote(date: string, day: Day, today: string, note: string): void {
    const id = `${date}-${day}`;
    transaction(this.db, () => {
      if (note.trim()) this.touchWorkout(date, day, today);
      this.db.run('UPDATE workout SET note = ?, updated_at = ? WHERE id = ?', [
        note.trim() ? note : '', this.now().toISOString(), id,
      ]);
      this.dropIfEmpty(id);
    });
  }

  /** The latest workouts before the date that included the exercise, newest first. */
  recentSets(exerciseId: string, before: string, limit = 2): { date: string; sets: LoggedSet[] }[] {
    return this.db
      .all<{ id: string; date: string }>(
        `SELECT DISTINCT w.id, w.date, w.day FROM workout w JOIN workout_set s ON s.workout_id = w.id
         WHERE s.exercise_id = ? AND w.date < ? ORDER BY w.date DESC, w.day DESC LIMIT ?`,
        [exerciseId, before, limit],
      )
      .map((w) => ({ date: w.date, sets: this.setsOf(w.id, exerciseId) }));
  }

  /** Every set of the exercise from workouts before the date. */
  setsBefore(exerciseId: string, date: string): LoggedSet[] {
    return this.db
      .all<SetRow>(
        `SELECT s.* FROM workout_set s JOIN workout w ON w.id = s.workout_id
         WHERE s.exercise_id = ? AND w.date < ? ORDER BY w.date, s.set_index`,
        [exerciseId, date],
      )
      .map(toSet);
  }

  /** All workouts, newest first. */
  history(): WorkoutSummary[] {
    return this.db.all<WorkoutSummary>(
      `SELECT w.id, w.date, w.day, (SELECT count(*) FROM workout_set s WHERE s.workout_id = w.id) AS setCount
       FROM workout w ORDER BY w.date DESC, w.updated_at DESC, w.day DESC`,
    );
  }

  /** Every set from this date on, with its exercise. */
  setsSince(date: string): WeekSet[] {
    const exercises = new Map(this.exercises().map((e) => [e.id, e]));
    return this.db
      .all<SetRow & { workout_id: string; date: string }>(
        'SELECT s.*, w.date FROM workout_set s JOIN workout w ON w.id = s.workout_id WHERE w.date >= ? ORDER BY w.date, s.set_index',
        [date],
      )
      .map((r) => ({ workoutId: r.workout_id, date: r.date, exercise: exercises.get(r.exercise_id)!, set: toSet(r) }));
  }

  /** The unit that the app opens on this date. */
  suggestedDay(today: string): Day {
    return suggestDay(this.days(), this.history(), today, (day) => !nextOpen(this.session(today, day, today).items, 0));
  }

  workoutDetail(id: string): { note: string; items: { exercise: Exercise; sets: LoggedSet[] }[] } {
    const note = this.db.all<{ note: string }>('SELECT note FROM workout WHERE id = ?', [id])[0]?.note ?? '';
    return { note, items: this.loggedItems(id).filter((i) => i.sets.length) };
  }

  /** The sets of a workout whose time is known, in the order they were done. */
  setTimes(id: string): SetTime[] {
    return this.db
      .all<{ exercise_id: string; done_at: string }>(
        'SELECT exercise_id, done_at FROM workout_set WHERE workout_id = ? AND done_at IS NOT NULL ORDER BY done_at, set_index', [id],
      )
      .map((r) => ({ exerciseId: r.exercise_id, at: Date.parse(r.done_at) }))
      .filter((t) => Number.isFinite(t.at));
  }

  /** The exercise's workouts, oldest first, at most the last `limit`. */
  exerciseHistory(exerciseId: string, limit = 12): { date: string; sets: LoggedSet[] }[] {
    return this.db
      .all<{ id: string; date: string }>(
        `SELECT DISTINCT w.id, w.date FROM workout w JOIN workout_set s ON s.workout_id = w.id
         WHERE s.exercise_id = ? ORDER BY w.date DESC, w.day DESC LIMIT ?`,
        [exerciseId, limit],
      )
      .reverse()
      .map((w) => ({ date: w.date, sets: this.setsOf(w.id, exerciseId) }));
  }

  /** Exercises that have sets but are in no day's plan. */
  formerExercises(): Exercise[] {
    return this.db
      .all<ExerciseRow>(
        `SELECT * FROM exercise WHERE id IN (SELECT exercise_id FROM workout_set)
         AND id NOT IN (SELECT exercise_id FROM plan_entry) ORDER BY name`,
      )
      .map(toExercise);
  }

  deleteWorkout(id: string): WorkoutSnapshot {
    return transaction(this.db, () => {
      const snapshot: WorkoutSnapshot = {
        workout: this.db.all('SELECT * FROM workout WHERE id = ?', [id]),
        workout_exercise: this.db.all('SELECT * FROM workout_exercise WHERE workout_id = ?', [id]),
        workout_set: this.db.all('SELECT * FROM workout_set WHERE workout_id = ?', [id]),
      };
      this.db.run('DELETE FROM workout WHERE id = ?', [id]);
      return snapshot;
    });
  }

  /** Brings a deleted workout back, unless a new one was started for the same day meanwhile. */
  restoreWorkout(s: WorkoutSnapshot): boolean {
    const id = s.workout[0]?.id;
    if (!id || this.db.all('SELECT 1 FROM workout WHERE id = ?', [id]).length) return false;
    transaction(this.db, () => {
      this.insert('workout', s.workout);
      this.insert('workout_exercise', s.workout_exercise);
      this.insert('workout_set', s.workout_set);
    });
    return true;
  }

  // Everything, for backup and import

  workoutsSince(timestamp: string | null): number {
    return this.db.all<{ n: number }>('SELECT count(*) AS n FROM workout WHERE updated_at > ?', [timestamp ?? ''])[0].n;
  }

  dump(): Dump {
    return Object.fromEntries(TABLES.map((t) => [t, this.rows(t)])) as Dump;
  }

  /** Replaces all training data. A dump that breaks any table rule changes nothing. */
  replaceAll(dump: Dump): void {
    transaction(this.db, () => {
      for (const t of [...TABLES].reverse()) this.db.run(`DELETE FROM ${t}`);
      for (const t of TABLES) this.insert(t, dump[t]);
    });
  }

  /** Back to the state after installation. The app lock keeps its setting. */
  reset(): void {
    transaction(this.db, () => {
      for (const t of [...TABLES].reverse()) this.db.run(`DELETE FROM ${t}`);
      this.db.run("DELETE FROM setting WHERE key = 'last_backup_at'");
    });
    this.seed();
  }

  /** Adds imported data. Workouts with the same ID are replaced, others stay. */
  merge(data: Dump, verify: (repo: Repository) => void): void {
    transaction(this.db, () => {
      for (const r of data.exercise) this.upsertExercise(toExercise(r as unknown as ExerciseRow));
      const known = this.usedDays();
      const lacking = data.training_day.filter((d) => !known.includes(String(d.key)));
      this.insert('training_day', lacking.map((d) => ({ ...d, position: null })));
      const planned = new Set(data.plan_entry.map((r) => String(r.day)));
      if (planned.size) {
        const active = this.days();
        const back = data.training_day.map(toDay).filter((d) => planned.has(d.key) && !active.some((a) => a.key === d.key));
        if (back.length) this.writeDays([...active, ...back]);
        // The plan of days that only this app has stays.
        for (const { key } of data.training_day) this.db.run('DELETE FROM plan_entry WHERE day = ?', [key]);
        this.insert('plan_entry', data.plan_entry);
      }
      for (const w of data.workout) this.db.run('DELETE FROM workout WHERE id = ?', [w.id]);
      this.insert('workout', data.workout);
      this.insert('workout_exercise', data.workout_exercise);
      this.insert('workout_set', data.workout_set);
      verify(this);
    });
  }

  // Internals

  private rows(table: (typeof TABLES)[number]): Row[] {
    return this.db.all<Row>(`SELECT ${COLUMNS[table].join(', ')} FROM ${table}`);
  }

  private insert(table: (typeof TABLES)[number], rows: Row[]): void {
    const cols = COLUMNS[table];
    const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
    for (const r of rows) this.db.run(sql, cols.map((c) => r[c] ?? null));
  }

  /** Leaves the default weight alone, only `setDefaultWeight` changes it. */
  private upsertExercise(e: Exercise): void {
    this.db.run(
      `INSERT INTO exercise (id, name, unit, cue, image_key, parts) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET
       name = excluded.name, unit = excluded.unit, cue = excluded.cue, image_key = excluded.image_key,
       parts = excluded.parts`,
      [e.id, e.name, e.unit, e.cue, e.imageKey, e.parts?.join(',') || null],
    );
  }

  /** The unit is fixed once sets exist, otherwise old seconds would turn into reps. */
  private keepUnit(e: Exercise): Exercise {
    if (!this.hasSets(e.id)) return e;
    const [{ unit }] = this.db.all<{ unit: Unit }>('SELECT unit FROM exercise WHERE id = ?', [e.id]);
    return { ...e, unit };
  }

  private writeDays(days: TrainingDay[]): void {
    const active = new Set(days.map((d) => d.key));
    days.forEach(({ key, name, weekdays }, position) =>
      this.db.run(
        `INSERT INTO training_day (key, name, weekdays, position) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET
         name = excluded.name, weekdays = excluded.weekdays, position = excluded.position`,
        [key, name, weekdays.join(''), position],
      ),
    );
    for (const key of this.usedDays())
      if (!active.has(key)) {
        this.db.run('DELETE FROM plan_entry WHERE day = ?', [key]);
        this.db.run("UPDATE training_day SET position = NULL, weekdays = '' WHERE key = ?", [key]);
        this.db.run('DELETE FROM training_day WHERE key = ?1 AND NOT EXISTS (SELECT 1 FROM workout WHERE day = ?1)', [key]);
      }
  }

  private writePlan(day: Day, items: PlanItem[]): void {
    this.db.run('DELETE FROM plan_entry WHERE day = ?', [day]);
    items.forEach((i, position) =>
      this.db.run('INSERT INTO plan_entry VALUES (?, ?, ?, ?, ?, ?, ?)', [
        day, position, i.exercise.id, i.targets.sets, i.targets.min, i.targets.max, i.restSeconds,
      ]),
    );
  }

  private setsOf(workoutId: string, exerciseId: string): LoggedSet[] {
    return this.db
      .all<SetRow>('SELECT * FROM workout_set WHERE workout_id = ? AND exercise_id = ? ORDER BY set_index', [workoutId, exerciseId])
      .map(toSet);
  }

  private loggedItems(workoutId: string): SessionItem[] {
    const sets = this.db.all<SetRow>('SELECT * FROM workout_set WHERE workout_id = ? ORDER BY set_index', [workoutId]);
    return this.db
      .all<ExerciseRow & TargetRow>(
        `SELECT e.*, we.target_sets, we.target_min, we.target_max FROM workout_exercise we
         JOIN exercise e ON e.id = we.exercise_id WHERE we.workout_id = ? ORDER BY we.position`,
        [workoutId],
      )
      .map((r) => ({
        exercise: toExercise(r),
        targets: toTargets(r),
        restSeconds: 0,
        sets: sets.filter((s) => s.exercise_id === r.id).map(toSet),
      }));
  }

  /** Creates the workout if needed and records which exercises and targets apply to it. */
  private touchWorkout(date: string, day: Day, today: string): string {
    const id = `${date}-${day}`;
    const items = this.session(date, day, today).items;
    this.db.run(
      `INSERT INTO workout (id, date, day, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET updated_at = excluded.updated_at`,
      [id, date, day, this.now().toISOString()],
    );
    const keep = new Set(items.map((i) => i.exercise.id));
    for (const { exercise } of this.loggedItems(id))
      if (!keep.has(exercise.id))
        this.db.run('DELETE FROM workout_exercise WHERE workout_id = ? AND exercise_id = ?', [id, exercise.id]);
    items.forEach((i, position) =>
      this.db.run(
        `INSERT INTO workout_exercise VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET position = excluded.position,
         target_sets = excluded.target_sets, target_min = excluded.target_min, target_max = excluded.target_max`,
        [id, i.exercise.id, position, i.targets.sets, i.targets.min, i.targets.max],
      ),
    );
    return id;
  }

  /** A workout without sets and note is no workout. */
  private dropIfEmpty(id: string): void {
    this.db.run(
      `DELETE FROM workout WHERE id = ?1 AND trim(note) = ''
       AND NOT EXISTS (SELECT 1 FROM workout_set WHERE workout_id = ?1)`,
      [id],
    );
  }
}
