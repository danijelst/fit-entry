import {
  AuthorizationRequestStatus, getRequestStatusForAuthorization, isHealthDataAvailable, queryQuantitySamples,
  queryStatisticsCollectionForQuantity, queryWorkoutSamples, requestAuthorization, WorkoutActivityType,
} from '@kingstinct/react-native-healthkit';
import { Linking } from 'react-native';
import { addDays, fromIsoDate, toIsoDate } from '../domain/dates';
import { type BodyData, type BodyRow, type CardioSession, type HealthAccess, type HealthData, WEIGHT_DAYS } from '../domain/health';
import type { Beat } from '../domain/pulse';

const READ = {
  toRead: [
    'HKQuantityTypeIdentifierStepCount', 'HKQuantityTypeIdentifierBodyMass', 'HKWorkoutTypeIdentifier', 'HKQuantityTypeIdentifierBodyFatPercentage',
    'HKQuantityTypeIdentifierLeanBodyMass', 'HKQuantityTypeIdentifierHeartRate',
  ],
} as const;
const BODY_YEARS = 10;
const KIND: Partial<Record<WorkoutActivityType, CardioSession['kind']>> = {
  [WorkoutActivityType.cycling]: 'cycling',
  [WorkoutActivityType.walking]: 'walking',
  [WorkoutActivityType.hiking]: 'walking',
};

/** iOS never tells which values the user refused. They look like values that do not exist. */
export const HEALTH_HIDES_DENIAL: boolean = true;

/** Tools that sign the app with a free Apple account may drop its right to HealthKit. iOS then answers every question with an error. */
export async function healthAccess(): Promise<HealthAccess> {
  if (!isHealthDataAvailable()) return 'unsupported';
  const status = await getRequestStatusForAuthorization(READ).catch(() => AuthorizationRequestStatus.unknown);
  return status === AuthorizationRequestStatus.unknown ? 'blocked' : 'ready';
}

export async function requestHealthPermission(): Promise<void> {
  await requestAuthorization(READ);
}

/** Reading before the question was asked is an error. */
const asked = async () => (await getRequestStatusForAuthorization(READ)) === AuthorizationRequestStatus.unnecessary;

export async function readHealth(today: string): Promise<HealthData> {
  if (!(await asked())) return { steps: null, weight: null, cardio: null };
  const endDate = fromIsoDate(addDays(today, 1));
  const since = (days: number) => ({ date: { startDate: fromIsoDate(addDays(today, -days)), endDate } });
  const [steps, weight, cardio] = await Promise.all([
    // Statistics remove duplicates when phone and watch both count.
    queryStatisticsCollectionForQuantity(
      'HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], fromIsoDate(today), { day: 1 }, { filter: since(6), unit: 'count' },
    ),
    queryQuantitySamples('HKQuantityTypeIdentifierBodyMass', { filter: since(WEIGHT_DAYS), unit: 'kg', limit: 0, ascending: true }),
    queryWorkoutSamples({ filter: since(7), limit: 0, ascending: true }),
  ]);
  return {
    steps: steps.flatMap((s) => (s.startDate ? [{ date: toIsoDate(s.startDate), count: Math.round(s.sumQuantity?.quantity ?? 0) }] : [])),
    weight: weight.map((s) => ({ date: toIsoDate(s.startDate), kg: s.quantity })),
    cardio: cardio.flatMap((w) => {
      const kind = KIND[w.workoutActivityType];
      return kind ? [{ date: toIsoDate(w.startDate), minutes: Math.round((w.endDate.getTime() - w.startDate.getTime()) / 60000), kind }] : [];
    }),
  };
}

/** Everything a body scale has written. Apple Health knows no body water, bone mass or basal rate, so those stay empty. */
export async function readBody(today: string): Promise<BodyData> {
  if (!(await asked())) return { weight: null, bodyFat: null, leanMass: null, bodyWater: [], boneMass: [], basalRate: [] };
  const filter = { date: { startDate: fromIsoDate(addDays(today, -365 * BODY_YEARS)), endDate: fromIsoDate(addDays(today, 1)) } };
  const all = { filter, limit: 0, ascending: true };
  const rows = (samples: readonly { startDate: Date; quantity: number }[], factor = 1): BodyRow[] =>
    samples.map((s) => ({ date: toIsoDate(s.startDate), value: s.quantity * factor }));
  const [weight, bodyFat, leanMass] = await Promise.all([
    queryQuantitySamples('HKQuantityTypeIdentifierBodyMass', { ...all, unit: 'kg' }),
    queryQuantitySamples('HKQuantityTypeIdentifierBodyFatPercentage', { ...all, unit: '%' }),
    queryQuantitySamples('HKQuantityTypeIdentifierLeanBodyMass', { ...all, unit: 'kg' }),
  ]);
  // HealthKit counts percent from 0 to 1.
  return { weight: rows(weight), bodyFat: rows(bodyFat, 100), leanMass: rows(leanMass), bodyWater: [], boneMass: [], basalRate: [] };
}

/** Pulse between two moments, oldest first. Null when the user was not asked yet. */
export async function readPulse(from: number, to: number): Promise<Beat[] | null> {
  if ((await healthAccess()) !== 'ready' || !(await asked())) return null;
  const samples = await queryQuantitySamples('HKQuantityTypeIdentifierHeartRate', {
    filter: { date: { startDate: new Date(from), endDate: new Date(to) } }, unit: 'count/min', limit: 0, ascending: true,
  });
  return samples.map((s) => ({ at: s.startDate.getTime(), bpm: Math.round(s.quantity) })).filter((b) => b.at >= from && b.at <= to);
}

/** The Health app itself lists under "Sharing" what Fit Entry may read. */
export const openHealthSettings = (): void => void Linking.openURL('x-apple-health://').catch(() => {});
export const installHealthProvider = async (): Promise<void> => {};
