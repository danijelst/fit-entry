// Browser preview for development only, with made-up values.
import { addDays } from '../domain/dates';
import type { BodyData, HealthAccess, HealthData } from '../domain/health';
import type { Beat } from '../domain/pulse';

/** iOS never tells which values the user refused. */
export const HEALTH_HIDES_DENIAL: boolean = false;
export const healthAccess = async (): Promise<HealthAccess> => 'ready';
export const requestHealthPermission = async (): Promise<void> => {};
export const readHealth = async (today: string): Promise<HealthData> => ({
  steps: [7100, 8700, 4900, 8500, 8000, 10000, 6240].map((count, i) => ({ date: addDays(today, i - 6), count })),
  weight: [83.6, 83.4, 83.5, 83.1, 82.9, 82.8, 82.4].map((kg, i) => ({ date: addDays(today, i * 7 - 42), kg })),
  cardio: [{ date: addDays(today, -1), minutes: 38, kind: 'cycling' }],
});
const series = (today: string, from: number, to: number) =>
  Array.from({ length: 20 }, (_, i) => ({ date: addDays(today, i * 7 - 133), value: from + ((to - from) * i) / 19 + Math.sin(i * 1.7) * Math.abs(to - from) * 0.12 }));
export const readBody = async (today: string): Promise<BodyData> => ({
  weight: series(today, 85.2, 82.4), bodyFat: series(today, 22.8, 19.6), leanMass: series(today, 65.8, 66.3),
  bodyWater: series(today, 48.1, 48.6), boneMass: series(today, 3.38, 3.4), basalRate: series(today, 1790, 1802),
});
export const readPulse = async (from: number, to: number): Promise<Beat[] | null> =>
  Array.from({ length: Math.floor((to - from) / 10_000) }, (_, i) => ({
    at: from + i * 10_000, bpm: Math.round(108 + 22 * Math.sin(i / 2.4) + 9 * Math.sin(i / 21) + 4 * Math.sin(i * 5)),
  }));
export const openHealthSettings = (): void => {};
export const installHealthProvider = async (): Promise<void> => {};
