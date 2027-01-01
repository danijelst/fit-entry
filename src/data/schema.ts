import type { Db } from './db';
import { transaction } from './db';

/** Append only. The index + 1 is stored as user_version. */
const MIGRATIONS = [
  `
  CREATE TABLE exercise (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
    unit TEXT NOT NULL CHECK (unit IN ('reps', 'seconds')),
    cue TEXT NOT NULL DEFAULT '' CHECK (length(cue) <= 300),
    image_key TEXT
  );
  CREATE TABLE plan_entry (
    day TEXT NOT NULL CHECK (day IN ('A', 'B')),
    position INTEGER NOT NULL CHECK (position >= 0),
    exercise_id TEXT NOT NULL REFERENCES exercise (id),
    target_sets INTEGER NOT NULL CHECK (target_sets BETWEEN 1 AND 10),
    target_min INTEGER NOT NULL CHECK (target_min BETWEEN 1 AND 999),
    target_max INTEGER NOT NULL CHECK (target_max BETWEEN target_min AND 999),
    rest_seconds INTEGER NOT NULL CHECK (rest_seconds BETWEEN 0 AND 3600),
    PRIMARY KEY (day, position),
    UNIQUE (day, exercise_id)
  );
  CREATE TABLE workout (
    id TEXT PRIMARY KEY NOT NULL,
    date TEXT NOT NULL,
    day TEXT NOT NULL CHECK (day IN ('A', 'B')),
    note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 2000),
    updated_at TEXT NOT NULL,
    UNIQUE (date, day),
    CHECK (id = date || '-' || day)
  );
  CREATE TABLE workout_exercise (
    workout_id TEXT NOT NULL REFERENCES workout (id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL REFERENCES exercise (id),
    position INTEGER NOT NULL,
    target_sets INTEGER NOT NULL,
    target_min INTEGER NOT NULL,
    target_max INTEGER NOT NULL,
    PRIMARY KEY (workout_id, exercise_id)
  );
  CREATE TABLE workout_set (
    workout_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    set_index INTEGER NOT NULL CHECK (set_index >= 0),
    weight_kg REAL CHECK (weight_kg BETWEEN 0 AND 999.99),
    value INTEGER CHECK (value BETWEEN 0 AND 999),
    PRIMARY KEY (workout_id, exercise_id, set_index),
    FOREIGN KEY (workout_id, exercise_id)
      REFERENCES workout_exercise (workout_id, exercise_id) ON DELETE CASCADE,
    CHECK (weight_kg IS NOT NULL OR value IS NOT NULL)
  );
  CREATE INDEX workout_set_exercise ON workout_set (exercise_id);
  CREATE TABLE setting (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `,
  // Body parts of own exercises, separated by commas.
  'ALTER TABLE exercise ADD COLUMN parts TEXT',
  // The default weight and the date of the last workout with the exercise when it was set, empty if there was none.
  `
  ALTER TABLE exercise ADD COLUMN default_kg REAL CHECK (default_kg > 0 AND default_kg <= 999.99);
  ALTER TABLE exercise ADD COLUMN default_after TEXT;
  `,
  // Any number of training days instead of A and B. A removed day has no position and stays for its workouts.
  // SQLite cannot drop a CHECK, so both tables are built again.
  `
  CREATE TABLE training_day (
    key TEXT PRIMARY KEY NOT NULL CHECK (length(key) = 1 AND key BETWEEN 'A' AND 'Z'),
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 20),
    weekday INTEGER CHECK (weekday BETWEEN 1 AND 7),
    position INTEGER CHECK (position >= 0)
  );
  INSERT INTO training_day VALUES ('A', 'Tag A', NULL, 0), ('B', 'Tag B', NULL, 1);
  CREATE TABLE plan_entry_new (
    day TEXT NOT NULL REFERENCES training_day (key),
    position INTEGER NOT NULL CHECK (position >= 0),
    exercise_id TEXT NOT NULL REFERENCES exercise (id),
    target_sets INTEGER NOT NULL CHECK (target_sets BETWEEN 1 AND 10),
    target_min INTEGER NOT NULL CHECK (target_min BETWEEN 1 AND 999),
    target_max INTEGER NOT NULL CHECK (target_max BETWEEN target_min AND 999),
    rest_seconds INTEGER NOT NULL CHECK (rest_seconds BETWEEN 0 AND 3600),
    PRIMARY KEY (day, position),
    UNIQUE (day, exercise_id)
  );
  INSERT INTO plan_entry_new SELECT day, position, exercise_id, target_sets, target_min, target_max, rest_seconds FROM plan_entry;
  DROP TABLE plan_entry;
  ALTER TABLE plan_entry_new RENAME TO plan_entry;
  CREATE TABLE workout_new (
    id TEXT PRIMARY KEY NOT NULL,
    date TEXT NOT NULL,
    day TEXT NOT NULL REFERENCES training_day (key),
    note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 2000),
    updated_at TEXT NOT NULL,
    UNIQUE (date, day),
    CHECK (id = date || '-' || day)
  );
  INSERT INTO workout_new SELECT id, date, day, note, updated_at FROM workout;
  DROP TABLE workout;
  ALTER TABLE workout_new RENAME TO workout;
  `,
  // Bound the set index (see MAX_SET_INDEX) so a crafted import or backup cannot store
  // a value that makes the workout view iterate millions of times. SQLite cannot add a
  // CHECK to an existing column, so the table is rebuilt; nothing else about it changes.
  `
  CREATE TABLE workout_set_new (
    workout_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    set_index INTEGER NOT NULL CHECK (set_index BETWEEN 0 AND 999),
    weight_kg REAL CHECK (weight_kg BETWEEN 0 AND 999.99),
    value INTEGER CHECK (value BETWEEN 0 AND 999),
    PRIMARY KEY (workout_id, exercise_id, set_index),
    FOREIGN KEY (workout_id, exercise_id)
      REFERENCES workout_exercise (workout_id, exercise_id) ON DELETE CASCADE,
    CHECK (weight_kg IS NOT NULL OR value IS NOT NULL)
  );
  INSERT INTO workout_set_new SELECT workout_id, exercise_id, set_index, weight_kg, value FROM workout_set;
  DROP TABLE workout_set;
  ALTER TABLE workout_set_new RENAME TO workout_set;
  CREATE INDEX workout_set_exercise ON workout_set (exercise_id);
  `,
  // When a set was saved during the workout, to match it with the pulse. Unknown for older sets and those added later.
  'ALTER TABLE workout_set ADD COLUMN done_at TEXT CHECK (length(done_at) <= 30)',
  // Units instead of training days: each can have any number of weekdays, stored as digits from 1, Monday, to 7.
  // Names that nobody changed follow the new word.
  `
  ALTER TABLE training_day ADD COLUMN weekdays TEXT NOT NULL DEFAULT '' CHECK (weekdays NOT GLOB '*[^1-7]*' AND length(weekdays) <= 7);
  UPDATE training_day SET weekdays = coalesce(weekday, '');
  ALTER TABLE training_day DROP COLUMN weekday;
  UPDATE training_day SET name = 'Einheit ' || substr(name, 5) WHERE name GLOB 'Tag [A-Z]';
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** `to` is for tests of older versions. */
export function migrate(db: Db, to = SCHEMA_VERSION): void {
  // Dropping a table that is built again would delete the rows that point to it. The setting only works outside of a transaction.
  db.exec('PRAGMA foreign_keys = OFF');
  const [{ user_version: current }] = db.all<{ user_version: number }>('PRAGMA user_version');
  if (current > SCHEMA_VERSION) throw new Error('database is newer than the app');
  for (let v = current; v < to; v++) {
    transaction(db, () => {
      db.exec(MIGRATIONS[v]);
      if (db.all('PRAGMA foreign_key_check').length) throw new Error('migration broke a reference');
      db.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }
  db.exec('PRAGMA foreign_keys = ON');
}
