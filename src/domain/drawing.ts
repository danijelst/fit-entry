// Parts the exercise drawings are made of.
// Positions are in a 200 × 150 box with y pointing down. Limb lengths are fixed, so joints bend like real ones.
export type P = readonly [x: number, y: number];
export type Tone = 'body' | 'muscle' | 'gear' | 'weight' | 'head';
export type Shape = { tone: Tone; width: number; points: P[] } | { tone: Tone; at: P; r: number };

export const BOX = { width: 200, height: 150 };
export const LIMB = { torso: 40, upperArm: 21, forearm: 20, thigh: 30, shin: 30 };
export const FLOOR = 142;

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const between = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
/** Angle in degrees: 0 is right, 90 is up. */
export const polar = (from: P, angle: number, length: number): P => {
  const r = (angle * Math.PI) / 180;
  return [from[0] + Math.cos(r) * length, from[1] - Math.sin(r) * length];
};
export const line = (tone: Tone, width: number, ...points: P[]): Shape => ({ tone, width, points });
export const dot = (tone: Tone, at: P, r: number): Shape => ({ tone, at, r });
export const floor = line('gear', 1.5, [8, FLOOR], [192, FLOOR]);

/** Middle joint and end of a two-part limb that reaches for a target. `side` chooses where it bends. */
export function reach(from: P, target: P, first: number, second: number, side: 1 | -1): { joint: P; end: P } {
  const [dx, dy] = [target[0] - from[0], target[1] - from[1]];
  const wanted = Math.hypot(dx, dy) || 0.01;
  const d = Math.min(first + second - 0.05, Math.max(Math.abs(first - second) + 0.05, wanted));
  const [ux, uy] = [dx / wanted, dy / wanted];
  const along = (first * first - second * second + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, first * first - along * along)) * side;
  return {
    joint: [from[0] + ux * along - uy * off, from[1] + uy * along + ux * off],
    end: [from[0] + ux * d, from[1] + uy * d],
  };
}

export type Muscle = 'chest' | 'core' | 'shoulder' | 'upperArm' | 'hip' | 'thigh' | 'calf' | 'forearm';

interface Pose {
  hip: P;
  /** Direction from hip to shoulder. */
  torso: number;
  hand: P;
  elbow: 1 | -1;
  foot: P;
  knee: 1 | -1;
  /** Direction from shoulder to head, if not in line with the torso. */
  head?: number;
  /** Direction of the toes. */
  toes?: number;
  muscles: Muscle[];
}

export const shoulderOf = (pose: Pick<Pose, 'hip' | 'torso'>) => polar(pose.hip, pose.torso, LIMB.torso);

export function person(pose: Pose): { legs: Shape[]; trunk: Shape[]; arm: Shape[]; hand: P; foot: P } {
  const { hip, torso, muscles } = pose;
  const tone = (m: Muscle): Tone => (muscles.includes(m) ? 'muscle' : 'body');
  const shoulder = shoulderOf(pose);
  const middle = between(hip, shoulder, 0.5);
  const arm = reach(shoulder, pose.hand, LIMB.upperArm, LIMB.forearm, pose.elbow);
  const leg = reach(hip, pose.foot, LIMB.thigh, LIMB.shin, pose.knee);
  return {
    legs: [
      line(tone('calf'), 7, leg.joint, leg.end),
      line('body', 5, leg.end, polar(leg.end, pose.toes ?? 0, 9)),
      line(tone('thigh'), 9, hip, leg.joint),
    ],
    trunk: [
      line(tone('core'), 12, hip, middle),
      line(tone('chest'), 12, middle, shoulder),
      ...(muscles.includes('hip') ? [dot('muscle', hip, 7.5)] : []),
      dot('head', polar(shoulder, pose.head ?? torso, 17), 9),
    ],
    arm: [
      line(tone('forearm'), 5.5, arm.joint, arm.end),
      line(tone('upperArm'), 6.5, shoulder, arm.joint),
      ...(muscles.includes('shoulder') ? [dot('muscle', shoulder, 6.5)] : []),
    ],
    hand: arm.end,
    foot: leg.end,
  };
}

export const plate = (at: P): Shape[] => [dot('weight', at, 15), dot('gear', at, 2.5)];
export const dumbbell = (at: P): Shape[] => [dot('weight', at, 7), dot('gear', at, 1.8)];

export interface Motion {
  /** What the coloured parts are, in German. */
  muscles: string;
  /** The slow, lowering half comes first. */
  lowersFirst?: boolean;
  /** 0 is the start position, 1 the turning point. */
  draw: (t: number) => Shape[];
}
