// Types for the versions of Android, iOS and the browser.
import type { BodyData, HealthAccess, HealthData } from '../domain/health';
import type { Beat } from '../domain/pulse';

/** iOS never tells which values the user refused. */
export const HEALTH_HIDES_DENIAL: boolean = false;
export const healthAccess = async (): Promise<HealthAccess> => 'unsupported';
export const requestHealthPermission = async (): Promise<void> => {};
export const readHealth = async (_today: string): Promise<HealthData> => ({ steps: null, weight: null, cardio: null });
export const readBody = async (_today: string): Promise<BodyData> =>
  ({ weight: null, bodyFat: null, leanMass: null, bodyWater: null, boneMass: null, basalRate: null });
export const readPulse = async (_from: number, _to: number): Promise<Beat[] | null> => null;
export const openHealthSettings = (): void => {};
export const installHealthProvider = async (): Promise<void> => {};
