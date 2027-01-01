import { EVERY_DAY, toggleWeekday } from './days';
import type { TrainingDay } from './types';

/** Days from 1, Monday, to 7, Sunday. */
export interface Reminder { on: boolean; days: number[]; hour: number; minute: number }

export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

const FIRST: Reminder = { on: false, days: [1, 4], hour: 18, minute: 0 };

export function readReminder(stored: string | null): Reminder {
  try {
    const r = JSON.parse(stored ?? '') as Reminder;
    const inside = (n: unknown, min: number, max: number) => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
    if (inside(r.hour, 0, 23) && inside(r.minute, 0, 59) && r.days.every((d) => inside(d, 1, 7)))
      return { on: r.on === true && r.days.length > 0, days: r.days, hour: r.hour, minute: r.minute };
  } catch {
    // Nothing stored yet.
  }
  return FIRST;
}

/** Units with weekdays decide when to remind. Without any, the days chosen in the settings count. */
export function followDays(r: Reminder, training: TrainingDay[]): Reminder {
  const days = EVERY_DAY.filter((w) => training.some((d) => d.weekdays.includes(w)));
  return days.length ? { ...r, days } : r;
}

export const toggleDay = (r: Reminder, day: number): Reminder => ({ ...r, days: toggleWeekday(r.days, day) });

export const formatTime = (r: Pick<Reminder, 'hour' | 'minute'>) => `${r.hour}:${String(r.minute).padStart(2, '0')}`;

/** "Mo., Do." or "Jeden Tag" */
export const describeWeekdays = (days: number[]) =>
  (days.length === 7 ? 'Jeden Tag' : days.map((d) => `${WEEKDAYS[d - 1].slice(0, 2)}.`).join(', '));

/** "Mo., Do. um 18:00 Uhr" */
export const describeReminder = (r: Reminder) =>
  `${describeWeekdays(r.days)} um ${formatTime(r)} Uhr`;
