// A body seen from the front and from behind, with a zone for every body part.
// Only the right half is described. x runs from the middle outwards, y from head to foot.
import { PART_GROUPS } from './catalog';
import type { BodyPart } from './types';

type P = readonly [x: number, y: number];
export type Side = 'front' | 'back';
export interface Zone {
  part: BodyPart;
  path: string;
}

type Shape = (points: P[]) => string;

/** Size of one view. The middle of the body is at half the width. */
export const VIEW = { width: 150, height: 302 };

const r = (n: number) => Math.round(n * 10) / 10;
/** A closed, smooth line through all points. */
export function smooth(points: P[]): string {
  const at = (i: number) => points[(i + points.length) % points.length];
  const curves = points.map((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const k = 1 / 6;
    return `C${r(b[0] + (c[0] - a[0]) * k)} ${r(b[1] + (c[1] - a[1]) * k)} ${r(c[0] - (d[0] - b[0]) * k)} ${r(c[1] - (d[1] - b[1]) * k)} ${c[0]} ${c[1]}`;
  });
  return `M${points[0][0]} ${points[0][1]}${curves.join('')}Z`;
}

export const HEAD = { cy: 20, rx: 12.5, ry: 16 };
const outline = (trunk: Shape, arm: Shape) => [
  // Trunk and leg. Reaches over the middle, so that both halves join without a seam.
  trunk([
    [-3, 30], [8, 31], [8.5, 41], [19, 48], [32, 53], [33, 72], [31, 96], [26, 122], [30, 150], [33, 174], [30, 203], [24, 222], [27, 243], [22, 268],
    [16, 283], [21, 294], [13, 298], [6, 295], [8, 281], [10, 258], [9, 240], [10, 222], [6, 194], [1.5, 163], [-3, 156], [-3, 95],
  ]),
  // Arm and hand
  arm([
    [26, 51], [38, 54], [45, 66], [47, 88], [53, 106], [60, 126], [63, 143], [68, 154], [67, 167], [61, 174], [57, 162], [55, 146], [47, 128], [40, 110], [34, 92], [30, 74],
  ]),
];

const zones = (trunk: Shape, arm: Shape): Record<Side, Zone[]> => {
  const sideDelt = arm([[38.5, 56.5], [44, 67], [45, 79], [40, 75.5], [41, 66]]);
  const innerDelt = arm([[32, 55], [37, 56], [39.7, 66], [38.3, 74.5], [34, 65]]);
  return {
    front: [
      { part: 'neckMuscles', path: trunk([[1.5, 38], [6.5, 36], [8, 43], [9, 50], [1.5, 53]]) },
      { part: 'upperTraps', path: trunk([[9.8, 43.5], [21, 50], [17, 52], [11, 51.5]]) },
      { part: 'frontDelt', path: innerDelt },
      { part: 'sideDelt', path: sideDelt },
      { part: 'upperChest', path: trunk([[1.5, 58], [14, 55.5], [28, 57], [30.5, 64], [16, 66], [1.5, 66.5]]) },
      { part: 'midChest', path: trunk([[1.5, 68], [16, 67.5], [31.5, 65.5], [31, 75], [16, 76.5], [1.5, 76]]) },
      { part: 'lowerChest', path: trunk([[1.5, 77.5], [16, 78], [30, 76.5], [25, 85], [15, 87.5], [1.5, 84]]) },
      { part: 'biceps', path: arm([[37, 78], [41, 80], [42.3, 91], [45, 104], [42.5, 107], [37, 92]]) },
      { part: 'brachialis', path: arm([[42.8, 83], [46.2, 92], [49.2, 106], [46.6, 106], [44, 94]]) },
      { part: 'forearmInner', path: arm([[43, 111], [51.5, 109], [58, 126], [61, 142], [57, 144], [49.5, 127]]) },
      { part: 'upperAbs', path: trunk([[1.5, 91], [12, 92], [15.5, 103], [15.5, 119], [8, 121], [1.5, 121]]) },
      { part: 'lowerAbs', path: trunk([[1.5, 123.5], [8, 123.5], [15.5, 121.5], [14, 135], [9, 148], [1.5, 155]]) },
      { part: 'obliques', path: trunk([[18, 91], [28, 88], [27.5, 104], [23.5, 121], [25.5, 140], [17, 145], [18, 122], [18.5, 106]]) },
      { part: 'adductors', path: trunk([[3, 160], [9.5, 163], [11.5, 176], [11, 190], [9, 201], [7.5, 194], [5, 178]]) },
      { part: 'rectusFemoris', path: trunk([[17, 160], [22, 163], [23.5, 182], [22, 200], [18, 208], [14.5, 200], [13.3, 182], [14, 168]]) },
      // The outer thigh and the drop above the knee
      { part: 'vasti', path: trunk([[24.5, 161], [29, 167], [30, 186], [27, 206], [23.5, 211], [23.7, 201], [25.3, 183]]) + trunk([[11.5, 197], [14, 204], [17, 210.5], [15.5, 215.5], [11.8, 210], [10.3, 203]]) },
    ],
    back: [
      { part: 'neckMuscles', path: trunk([[1.5, 34], [6.5, 34], [7.5, 41], [1.5, 44]]) },
      { part: 'upperTraps', path: trunk([[1.5, 46], [8.5, 43.5], [20, 50], [12, 54], [1.5, 59]]) },
      { part: 'rearDelt', path: innerDelt },
      { part: 'sideDelt', path: sideDelt },
      { part: 'midBack', path: trunk([[1.5, 62], [12, 56.5], [21, 59], [21, 72], [13, 87], [1.5, 93]]) },
      { part: 'lats', path: trunk([[24, 60], [29.5, 64], [31, 75], [28, 95], [19, 109], [10, 104], [7, 97], [14.5, 89.5], [22.5, 75]]) },
      { part: 'lowerBack', path: trunk([[1.5, 113], [8, 108], [18, 114], [23, 127], [20, 137], [1.5, 141]]) },
      { part: 'tricepsLong', path: arm([[37, 78], [41, 80], [42, 92], [43.5, 106], [41.5, 105], [37, 92]]) },
      { part: 'tricepsLateral', path: arm([[42.5, 81], [45, 84], [47.2, 95], [48, 104], [45, 102], [43.5, 92]]) },
      { part: 'forearmOuter', path: arm([[43, 111], [51.5, 109], [58, 126], [61, 142], [57, 144], [49.5, 127]]) },
      { part: 'gluteSide', path: trunk([[9, 146.5], [17, 143], [26, 148], [30, 160], [23, 153.5]]) },
      { part: 'gluteMax', path: trunk([[1.5, 151], [12, 149.5], [22, 155], [28, 165], [20, 174], [3, 171]]) },
      { part: 'hamstrings', path: trunk([[6, 178], [18, 178], [29, 173], [29, 192], [24, 213], [13, 214], [8, 197]]) },
      { part: 'upperCalf', path: trunk([[12, 228], [18, 224], [25, 237], [23.5, 246], [17.5, 249], [11, 243]]) },
      { part: 'lowerCalf', path: trunk([[11.5, 247], [17.5, 251], [23, 248.5], [20.5, 259], [16.5, 268], [12, 260]]) },
    ],
  };
};

/** A woman's trunk and legs: how much wider or narrower than a man's at some heights. */
const FEMALE: P[] = [[36, 0.8], [48, 0.84], [90, 0.87], [120, 0.82], [152, 1.1], [172, 1.12], [205, 1.02], [245, 0.94], [302, 0.9]];
function widthAt(y: number): number {
  const i = FEMALE.findIndex(([h]) => h >= y);
  if (i <= 0) return FEMALE[i === 0 ? 0 : FEMALE.length - 1][1];
  const [[y1, w1], [y2, w2]] = [FEMALE[i - 1], FEMALE[i]];
  return w1 + ((w2 - w1) * (y - y1)) / (y2 - y1);
}
const femaleTrunk: Shape = (points) => smooth(points.map(([x, y]) => [r(x * widthAt(y)), y]));
const FEMALE_ARM = 4.5;
/** Closer to the trunk and slimmer around its middle line. */
const femaleArm: Shape = (points) => smooth(points.map(([x, y]) => {
  const middle = 35 + Math.max(0, y - 66) * 0.3;
  return [r(middle - FEMALE_ARM + (x - middle) * 0.84), y];
}));

export type Body = 'male' | 'female';
export const BODIES: Record<Body, { outline: string[]; zones: Record<Side, Zone[]>; hair?: Record<Side, string> }> = {
  male: { outline: outline(smooth, smooth), zones: zones(smooth, smooth) },
  female: {
    outline: outline(femaleTrunk, femaleArm),
    zones: zones(femaleTrunk, femaleArm),
    // Chin-length hair, half of it
    hair: {
      front: smooth([[-2, 1], [9, 4], [15.5, 14], [15.5, 28], [14, 38], [10, 38], [8.5, 30], [11, 20], [6, 10], [-2, 9]]),
      back: smooth([[-2, 1], [9, 4], [15.5, 14], [15.5, 28], [14, 36], [7, 38], [-2, 38]]),
    },
  },
};

/** Where a finger may land. The parts of a group are too small to hit one by one, so they share an area. */
export interface Target {
  parts: BodyPart[];
  /** Left, top, right, bottom. Larger than the drawing, never overlapping another area. */
  hit: readonly [number, number, number, number];
}
/** The whole group that starts with this part. */
const all = (first: BodyPart): BodyPart[] => PART_GROUPS.find((g) => g.parts[0] === first)!.parts;
const SHOULDER_HIT = [31, 40, 64, 74] as const;
const UPPER_ARM_HIT = [35, 74.5, 72, 108] as const;
const FOREARM_HIT = [36, 108.5, 74, 156] as const;
export const TARGETS: Record<Side, Target[]> = {
  front: [
    { parts: all('neckMuscles'), hit: [0, 12, 30, 51] },
    { parts: all('frontDelt'), hit: SHOULDER_HIT },
    { parts: all('upperChest'), hit: [0, 51, 31, 89] },
    { parts: all('biceps'), hit: UPPER_ARM_HIT },
    { parts: all('forearmInner'), hit: FOREARM_HIT },
    { parts: all('upperAbs'), hit: [0, 89, 35, 156] },
    { parts: ['adductors'], hit: [0, 157, 15.5, 206] },
    { parts: all('rectusFemoris'), hit: [16, 157, 50, 222] },
  ],
  back: [
    { parts: all('neckMuscles'), hit: [0, 12, 30, 54] },
    { parts: all('frontDelt'), hit: SHOULDER_HIT },
    { parts: all('midBack'), hit: [0, 54, 31, 141] },
    { parts: all('tricepsLong'), hit: UPPER_ARM_HIT },
    { parts: all('forearmInner'), hit: FOREARM_HIT },
    { parts: all('gluteMax'), hit: [0, 142, 35, 175] },
    { parts: ['hamstrings'], hit: [0, 176, 45, 220] },
    { parts: all('upperCalf'), hit: [0, 221, 45, 280] },
  ],
};

/** The picture enlarged to one group, where each of its parts has an area of its own. */
export interface CloseUp {
  parts: BodyPart[];
  /** Both sides show the right arm of the front next to the left arm of the back. The middle is then between the bodies. */
  side: Side | 'both';
  center: P;
  /** Smallest visible width and height. With both sides, the width is left out from the middle of each body. */
  size: P;
  targets: (Target & { side: Side })[];
}
const on = (side: Side, parts: Partial<Record<BodyPart, Target['hit']>>) =>
  Object.entries(parts).map(([part, hit]) => ({ side, parts: [part as BodyPart], hit }));

/** `arm` moves everything that belongs to the arm. */
const closeUps = (arm: number): CloseUp[] => [
  { parts: all('neckMuscles'), side: 'back', center: [0, 46], size: [72, 50], targets: on('back', { neckMuscles: [0, 28, 34, 44.5], upperTraps: [0, 45, 34, 64] }) },
  {
    parts: all('frontDelt'), side: 'both', center: [0, 68], size: [6 - arm, 60],
    targets: [
      ...on('front', { frontDelt: [8 - arm, 46, 38.5 - arm, 90], sideDelt: [39 - arm, 46, 69 - arm, 90] }),
      ...on('back', { sideDelt: [39 - arm, 46, 69 - arm, 90], rearDelt: [8 - arm, 46, 38.5 - arm, 90] }),
    ],
  },
  { parts: all('upperChest'), side: 'front', center: [0, 71], size: [68, 62], targets: on('front', { upperChest: [0, 50, 34, 66.5], midChest: [0, 67, 34, 76.5], lowerChest: [0, 77, 34, 92] }) },
  { parts: all('midBack'), side: 'back', center: [0, 99], size: [72, 92], targets: on('back', { midBack: [0, 55, 14, 94], lats: [14.5, 55, 34, 110], lowerBack: [0, 110.5, 34, 143] }) },
  { parts: all('biceps'), side: 'front', center: [43 - arm, 93], size: [72, 62], targets: on('front', { biceps: [18 - arm, 74, 42.8 - arm, 112], brachialis: [43.3 - arm, 74, 68 - arm, 112] }) },
  { parts: all('tricepsLong'), side: 'back', center: [43 - arm, 93], size: [72, 62], targets: on('back', { tricepsLong: [18 - arm, 74, 42.4 - arm, 112], tricepsLateral: [42.9 - arm, 74, 68 - arm, 112] }) },
  {
    parts: all('forearmInner'), side: 'both', center: [0, 127], size: [28 - arm, 60],
    targets: [...on('front', { forearmInner: [34 - arm, 104, 66 - arm, 150] }), ...on('back', { forearmOuter: [34 - arm, 104, 66 - arm, 150] })],
  },
  { parts: all('upperAbs'), side: 'front', center: [0, 121], size: [72, 80], targets: on('front', { upperAbs: [0, 86, 16.5, 121.5], lowerAbs: [0, 122, 16.5, 160], obliques: [17, 84, 31, 152] }) },
  { parts: all('gluteMax'), side: 'back', center: [0, 159], size: [76, 56], targets: on('back', { gluteSide: [7, 136, 37, 154], gluteMax: [0, 154.5, 37, 182] }) },
  { parts: all('rectusFemoris'), side: 'front', center: [0, 187], size: [76, 66], targets: on('front', { rectusFemoris: [10, 156, 23.8, 218], vasti: [24.3, 156, 38, 218] }) },
  { parts: all('upperCalf'), side: 'back', center: [0, 246], size: [72, 58], targets: on('back', { upperCalf: [4, 220, 34, 247.8], lowerCalf: [4, 248.2, 34, 274] }) },
];
export const CLOSE_UPS: Record<Body, CloseUp[]> = { male: closeUps(0), female: closeUps(5) };
