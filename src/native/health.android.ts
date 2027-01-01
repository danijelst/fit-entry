import { Linking } from 'react-native';
import {
  aggregateGroupByPeriod, ExerciseType, FeatureStatus, getFeatureStatus, getGrantedPermissions, getSdkStatus,
  HealthConnectFeature, initialize, openHealthConnectSettings, readRecords, type RecordResult, type RecordType,
  requestPermission, SdkAvailabilityStatus,
} from 'react-native-health-connect';
import { addDays, fromIsoDate, toIsoDate } from '../domain/dates';
import { type BodyData, type BodyRow, type CardioSession, type HealthAccess, type HealthData, WEIGHT_DAYS } from '../domain/health';
import type { Beat } from '../domain/pulse';

const READ = [
  'Steps', 'Weight', 'ExerciseSession', 'BodyFat', 'LeanBodyMass', 'BodyWaterMass', 'BoneMass', 'BasalMetabolicRate', 'HeartRate',
] as const;
/** iOS never tells which values the user refused. */
export const HEALTH_HIDES_DENIAL: boolean = false;
const BODY_YEARS = 10;
const KIND: Record<number, CardioSession['kind']> = {
  [ExerciseType.BIKING]: 'cycling',
  [ExerciseType.BIKING_STATIONARY]: 'cycling',
  [ExerciseType.WALKING]: 'walking',
  [ExerciseType.HIKING]: 'walking',
};

export async function healthAccess(): Promise<HealthAccess> {
  const status = await getSdkStatus();
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'unsupported';
  if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) return 'needs-provider';
  return (await initialize()) ? 'ready' : 'unsupported';
}

export async function requestHealthPermission(): Promise<void> {
  // Without the history permission only the last 30 days before the first grant are readable.
  const history = await getFeatureStatus(HealthConnectFeature.READ_HEALTH_DATA_HISTORY).catch(() => null);
  await requestPermission([
    ...READ.map((recordType) => ({ accessType: 'read' as const, recordType })),
    ...(history === FeatureStatus.AVAILABLE
      ? [{ accessType: 'read' as const, recordType: 'ReadHealthDataHistory' as const }]
      : []),
  ]);
}

export async function readHealth(today: string): Promise<HealthData> {
  const granted = await grantedTypes();
  const end = fromIsoDate(addDays(today, 1));
  const since = (days: number) => ({
    operator: 'between' as const,
    startTime: fromIsoDate(addDays(today, -days)).toISOString(),
    endTime: end.toISOString(),
  });

  const [steps, weight, cardio] = await Promise.all([
    granted.has('Steps')
      ? // Aggregation removes duplicates when phone and watch both count.
        aggregateGroupByPeriod({
          recordType: 'Steps', timeRangeFilter: since(6), timeRangeSlicer: { period: 'DAYS', length: 1 },
        }).then((rows) => rows.map((r) => ({ date: r.startTime.slice(0, 10), count: r.result.COUNT_TOTAL ?? 0 })))
      : null,
    granted.has('Weight')
      ? readAll('Weight', since(WEIGHT_DAYS)).then((rows) =>
          rows.map((r) => ({ date: toIsoDate(new Date(r.time)), kg: r.weight.inKilograms })),
        )
      : null,
    granted.has('ExerciseSession')
      ? readAll('ExerciseSession', since(7)).then((rows) =>
          rows
            .filter((r) => KIND[r.exerciseType])
            .map((r) => ({
              date: toIsoDate(new Date(r.startTime)),
              minutes: Math.round((Date.parse(r.endTime) - Date.parse(r.startTime)) / 60000),
              kind: KIND[r.exerciseType],
            })),
        )
      : null,
  ]);
  return { steps, weight, cardio };
}

/** Everything a body scale has written, as far back as Health Connect lets the app read. */
export async function readBody(today: string): Promise<BodyData> {
  const granted = await grantedTypes();
  const range = {
    operator: 'between' as const,
    startTime: fromIsoDate(addDays(today, -365 * BODY_YEARS)).toISOString(),
    endTime: fromIsoDate(addDays(today, 1)).toISOString(),
  };
  const rows = async <T extends RecordType>(type: T, value: (r: RecordResult<T>) => number): Promise<BodyRow[] | null> =>
    granted.has(type)
      ? (await readAll(type, range)).map((r) => ({ date: toIsoDate(new Date((r as unknown as { time: string }).time)), value: value(r) }))
      : null;
  const [weight, bodyFat, leanMass, bodyWater, boneMass, basalRate] = await Promise.all([
    rows('Weight', (r) => r.weight.inKilograms),
    rows('BodyFat', (r) => r.percentage),
    rows('LeanBodyMass', (r) => r.mass.inKilograms),
    rows('BodyWaterMass', (r) => r.mass.inKilograms),
    rows('BoneMass', (r) => r.mass.inKilograms),
    rows('BasalMetabolicRate', (r) => r.basalMetabolicRate.inKilocaloriesPerDay),
  ]);
  return { weight, bodyFat, leanMass, bodyWater, boneMass, basalRate };
}

/** Pulse between two moments, oldest first. Null when the user did not allow it. */
export async function readPulse(from: number, to: number): Promise<Beat[] | null> {
  if ((await healthAccess()) !== 'ready' || !(await grantedTypes()).has('HeartRate')) return null;
  const records = await readAll('HeartRate', {
    operator: 'between', startTime: new Date(from).toISOString(), endTime: new Date(to).toISOString(),
  });
  // A watch may put hours into one record, so it can reach beyond the workout.
  return records
    .flatMap((r) => r.samples.map((s) => ({ at: Date.parse(s.time), bpm: s.beatsPerMinute })))
    .filter((b) => b.at >= from && b.at <= to)
    .sort((a, b) => a.at - b.at);
}

const grantedTypes = async () => new Set((await getGrantedPermissions()).map((p) => p.recordType as string));

async function readAll<T extends RecordType>(
  type: T,
  timeRangeFilter: { operator: 'between'; startTime: string; endTime: string },
): Promise<RecordResult<T>[]> {
  const rows: RecordResult<T>[] = [];
  let pageToken: string | undefined;
  do {
    const page = await readRecords(type, { timeRangeFilter, ascendingOrder: true, pageToken });
    rows.push(...page.records);
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return rows;
}

export const openHealthSettings = (): void => openHealthConnectSettings();

export const installHealthProvider = async (): Promise<void> => {
  await Linking.openURL('market://details?id=com.google.android.apps.healthdata&url=healthconnect%3A%2F%2Fonboarding');
};
