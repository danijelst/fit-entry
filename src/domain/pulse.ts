/** One measurement of the pulse. Times are milliseconds since 1970. */
export interface Beat { at: number; bpm: number }
/** When a set was saved, which is right after it was done. */
export interface SetTime { exerciseId: string; at: number }

export interface Block { exerciseId: string; from: number; to: number }

const MINUTE = 60_000;
/** A set and the rest before it. What lies further back was a longer break. */
const LEAD = 5 * MINUTE;
const AFTER = 2 * MINUTE;
/** Without a measurement for this long, the line has a gap. */
const GAP = 3 * MINUTE;
const POINTS = 120;

/** The time around a workout in which the pulse matters. */
export const pulseWindow = (times: SetTime[]) =>
  times.length ? { from: Math.min(...times.map((t) => t.at)) - LEAD, to: Math.max(...times.map((t) => t.at)) + AFTER } : null;

/**
 * Which exercise was done when. The time up to each set, including the rest before it, belongs to its exercise.
 * Alternating exercises get several blocks.
 */
export function blocks(times: SetTime[]): Block[] {
  const result: Block[] = [];
  let before = -Infinity;
  for (const { exerciseId, at } of [...times].sort((a, b) => a.at - b.at)) {
    const last = result[result.length - 1];
    if (last?.exerciseId === exerciseId && at - before <= LEAD) last.to = at;
    else result.push({ exerciseId, from: Math.max(before, at - LEAD), to: at });
    before = at;
  }
  return result;
}

/** Average and highest pulse of the beats, null without any. */
export function pulseStats(beats: Beat[]) {
  if (!beats.length) return null;
  return {
    average: Math.round(beats.reduce((n, b) => n + b.bpm, 0) / beats.length),
    max: beats.reduce((n, b) => Math.max(n, b.bpm), 0),
  };
}

/** Pulse of one exercise. A beat on the border counts for the exercise that ends there. */
export const exercisePulse = (beats: Beat[], list: Block[], exerciseId: string) =>
  pulseStats(beats.filter((b) => list.some((k) => k.exerciseId === exerciseId && b.at > k.from && b.at <= k.to)));

/** Lines for a chart: averages of short, equal spans, split where nothing was measured. */
export function pulseLines(beats: Beat[], from: number, to: number): Beat[][] {
  const span = (to - from) / POINTS;
  const sums = new Map<number, { at: number; bpm: number; n: number }>();
  for (const b of beats) {
    const key = Math.floor((b.at - from) / span);
    const s = sums.get(key) ?? { at: 0, bpm: 0, n: 0 };
    sums.set(key, { at: s.at + b.at, bpm: s.bpm + b.bpm, n: s.n + 1 });
  }
  const lines: Beat[][] = [];
  for (const { at, bpm, n } of [...sums].sort(([a], [b]) => a - b).map(([, s]) => s)) {
    const point = { at: at / n, bpm: bpm / n };
    const line = lines[lines.length - 1];
    if (line && point.at - line[line.length - 1].at <= GAP) line.push(point);
    else lines.push([point]);
  }
  return lines;
}
