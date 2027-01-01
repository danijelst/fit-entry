// Drawings of the exercises, computed for any moment of the movement. Seen from the side unless noted.
import { between, dot, dumbbell, FLOOR, floor, LIMB, line, mix, type Motion, type P, person, plate, polar, reach, shoulderOf } from './drawing';
import { CALISTHENICS_MOTIONS } from './calisthenicsMotions';
import { FOCUS_MOTIONS } from './focusMotions';
import { MORE_MOTIONS } from './moreMotions';

export const MOTIONS: Record<string, Motion> = {
  // Squat
  A1: {
    muscles: 'Oberschenkel und Gesäß', lowersFirst: true,
    draw: (t) => {
      const pose = { hip: between([93, 80], [72, 111], t), torso: mix(87, 58, t) };
      const shoulder = shoulderOf(pose);
      const bar: P = [shoulder[0] - 5, shoulder[1] - 2];
      const p = person({ ...pose, hand: [shoulder[0] + 6, shoulder[1] - 1], elbow: 1, foot: [92, 138], knee: -1, head: mix(87, 72, t), muscles: ['thigh', 'hip'] });
      return [floor, ...p.legs, ...p.trunk, ...plate(bar), ...p.arm];
    },
  },
  // Bench press
  A2: {
    muscles: 'Brust und Oberarme', lowersFirst: true,
    draw: (t) => {
      const p = person({ hip: [118, 88], torso: 180, hand: between([80, 49], [84, 75], t), elbow: 1, foot: [146, 138], knee: -1, muscles: ['chest', 'upperArm'] });
      return [
        floor, line('gear', 5, [48, 98], [126, 98]), line('gear', 2.5, [60, 98], [60, FLOOR]), line('gear', 2.5, [116, 98], [116, FLOOR]),
        ...p.legs, ...p.trunk, ...p.arm, ...plate(p.hand),
      ];
    },
  },
  // Cable row
  A3: {
    muscles: 'Rücken und Oberarme',
    draw: (t) => {
      const p = person({ hip: [66, 112], torso: mix(76, 94, t), hand: between([112, 84], [81, 92], t), elbow: 1, foot: [118, 116], knee: -1, toes: 70, muscles: ['chest', 'upperArm'] });
      return [
        floor, line('gear', 5, [46, 121], [88, 121]), line('gear', 2.5, [67, 121], [67, FLOOR]), line('gear', 3, [126, 126], [131, 100]),
        line('gear', 3, [172, 20], [172, FLOOR]), dot('gear', [172, 88], 4), line('gear', 1.5, p.hand, [172, 88]),
        ...p.legs, ...p.trunk, ...p.arm, line('gear', 3, [p.hand[0], p.hand[1] - 5], [p.hand[0], p.hand[1] + 5]),
      ];
    },
  },
  // Lying leg curl
  A4: {
    muscles: 'Rückseite der Oberschenkel',
    draw: (t) => {
      const knee: P = [129.9, 87.5];
      const foot = polar(knee, mix(4, 112, t), LIMB.shin - 0.2);
      const p = person({ hip: [100, 87], torso: 180, hand: [47, 112], elbow: -1, foot, knee: 1, head: 172, toes: mix(4, 112, t) + 80, muscles: ['thigh'] });
      return [
        floor, line('gear', 5, [36, 97], [124, 97]), line('gear', 2.5, [52, 97], [52, FLOOR]), line('gear', 2.5, [112, 97], [112, FLOOR]),
        line('gear', 2.5, [130, 97], polar(knee, mix(4, 112, t) - 16, 28)),
        ...p.legs, ...p.trunk, ...p.arm, dot('weight', polar(foot, mix(4, 112, t) - 90, -7), 5),
      ];
    },
  },
  // Lateral raise, seen from the front
  A5: {
    muscles: 'Schultern',
    draw: (t) => {
      const sides = [-1, 1] as const;
      const limb = (side: 1 | -1) => {
        const shoulder: P = [100 + side * 12, 48];
        const angle = mix(-80, -2, t);
        const at = (from: P, a: number, length: number): P => {
          const q = polar(from, a, length);
          return [from[0] + side * (q[0] - from[0]), q[1]];
        };
        const elbow = at(shoulder, angle, LIMB.upperArm);
        const hand = at(elbow, angle + 10, LIMB.forearm);
        return [line('body', 5.5, elbow, hand), line('body', 6.5, shoulder, elbow), dot('muscle', shoulder, 6.5), ...dumbbell(hand)];
      };
      return [
        floor,
        ...sides.flatMap((s) => [line('body', 9, [100 + s * 6, 84], [100 + s * 9, 112]), line('body', 7, [100 + s * 9, 112], [100 + s * 11, 138])]),
        line('body', 14, [100, 52], [100, 82]), line('body', 8, [90, 49], [110, 49]), dot('head', [100, 29], 9),
        ...sides.flatMap(limb),
      ];
    },
  },
  // Plank: only breathing moves
  A6: {
    muscles: 'Bauch und Rumpf',
    draw: (t) => {
      const p = person({ hip: [100, mix(120, 118.4, t)], torso: mix(170.5, 173, t), hand: [40, 138], elbow: -1, foot: [158.6, 132.2], knee: -1, head: 172, toes: 270, muscles: ['core', 'chest'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  // Back extension on the 45° bench
  A7: {
    muscles: 'Unterer Rücken und Gesäß',
    draw: (t) => {
      const pose = { hip: [98, 88] as P, torso: mix(-48, 44, t) };
      const chest = polar(pose.hip, pose.torso, 27);
      const p = person({ ...pose, hand: polar(chest, pose.torso - 90, 7), elbow: -1, foot: polar(pose.hip, 226, 59.9), knee: 1, toes: 45, muscles: ['core', 'hip'] });
      return [
        floor, line('gear', 3, [70, FLOOR], [101, 104]), line('gear', 3, [101, 104], [101, FLOOR]), line('gear', 7, [84, 113], [101, 97]), line('gear', 3, [49, 129], [64, FLOOR]),
        ...p.legs, ...p.trunk, ...p.arm,
      ];
    },
  },
  // Romanian deadlift
  B1: {
    muscles: 'Rückseite der Oberschenkel und Gesäß', lowersFirst: true,
    draw: (t) => {
      const pose = { hip: between([95, 80], [79, 86], t), torso: mix(87, 18, t) };
      const p = person({ ...pose, hand: [mix(102, 111, t), shoulderOf(pose)[1] + 40.4], elbow: 1, foot: [97, 138], knee: -1, head: mix(87, 30, t), muscles: ['thigh', 'hip'] });
      return [floor, ...p.legs, ...p.trunk, ...plate(p.hand), ...p.arm];
    },
  },
  // Seated shoulder press
  B2: {
    muscles: 'Schultern und Oberarme',
    draw: (t) => {
      const p = person({ hip: [88, 106], torso: 91, hand: between([101, 58], [93, 26], t), elbow: 1, foot: [122, 138], knee: -1, muscles: ['shoulder', 'upperArm'] });
      return [
        floor, line('gear', 5, [74, 116], [108, 116]), line('gear', 5, [76, 114], [75, 66]), line('gear', 2.5, [90, 116], [90, FLOOR]),
        ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand),
      ];
    },
  },
  // Lat pulldown
  B3: {
    muscles: 'Rücken und Oberarme',
    draw: (t) => {
      const p = person({ hip: [84, 108], torso: mix(90, 100, t), hand: between([97, 31], [97, 66], t), elbow: 1, foot: [116, 138], knee: -1, muscles: ['chest', 'upperArm'] });
      return [
        floor, line('gear', 5, [68, 118], [102, 118]), line('gear', 2.5, [85, 118], [85, FLOOR]), line('gear', 3, [140, 8], [140, FLOOR]), line('gear', 3, [97, 8], [140, 8]),
        dot('gear', [97, 8], 4), line('gear', 1.5, [97, 8], p.hand), line('gear', 2.5, [112, 92], [140, 92]), dot('gear', [112, 93], 4.5),
        ...p.legs, ...p.trunk, ...p.arm, dot('weight', p.hand, 4),
      ];
    },
  },
  // Leg press, the sled moves on a 40° rail
  B4: {
    muscles: 'Oberschenkel und Gesäß', lowersFirst: true,
    draw: (t) => {
      const hip: P = [68, 114];
      const foot = polar(hip, 40, mix(58, 33, t));
      const sled = polar(foot, 40, 5);
      const p = person({ hip, torso: 128, hand: [80, 126], elbow: 1, foot, knee: -1, head: 118, toes: 130, muscles: ['thigh', 'hip'] });
      return [
        floor, line('gear', 6, [32, 78], [62, 124]), line('gear', 6, [62, 124], [84, 128]), line('gear', 2.5, [60, 124], [54, FLOOR]),
        line('gear', 2.5, [92, FLOOR], [182, 66]), line('gear', 5, polar(sled, 130, 18), polar(sled, 310, 35)), line('gear', 3, sled, polar(sled, 40, 20)),
        ...p.legs, ...p.trunk, ...p.arm, ...plate(polar(sled, 40, 20)),
      ];
    },
  },
  // Incline dumbbell press
  B5: {
    muscles: 'Obere Brust und Oberarme', lowersFirst: true,
    draw: (t) => {
      const p = person({ hip: [112, 108], torso: 142, hand: between([82, 44], [92, 72], t), elbow: 1, foot: [144, 138], knee: -1, muscles: ['chest', 'upperArm'] });
      return [
        floor, line('gear', 5, [62, 80], [108, 117]), line('gear', 5, [108, 117], [128, 117]), line('gear', 2.5, [112, 117], [112, FLOOR]), line('gear', 2.5, [78, 94], [78, FLOOR]),
        ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand),
      ];
    },
  },
  // One-arm dumbbell row, one hand and one knee on the bench
  B6: {
    muscles: 'Rücken und Oberarme',
    draw: (t) => {
      const pose = { hip: [76, 84] as P, torso: 12 };
      const shoulder = shoulderOf(pose);
      const support = reach(shoulder, [126, 111], LIMB.upperArm, LIMB.forearm, 1);
      const p = person({ ...pose, hand: between([113, 114], [96, 88], t), elbow: 1, foot: [66, 138], knee: -1, head: 22, muscles: ['chest', 'upperArm'] });
      const knee: P = [87, 111];
      return [
        floor, line('gear', 5, [56, 118], [150, 118]), line('gear', 2.5, [76, 118], [76, FLOOR]), line('gear', 2.5, [138, 118], [138, FLOOR]),
        line('body', 5.5, support.joint, support.end), line('body', 6.5, shoulder, support.joint),
        line('body', 7, knee, [58, 112]), line('body', 9, pose.hip, knee),
        ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand),
      ];
    },
  },
  // Lying leg raise
  B7: {
    muscles: 'Bauch',
    draw: (t) => {
      const hip: P = [92, 132];
      const angle = mix(7, 82, t);
      const p = person({ hip, torso: 180, hand: [92, 138], elbow: -1, foot: polar(hip, angle, 59.8), knee: -1, head: 176, toes: angle + 75, muscles: ['core'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  ...MORE_MOTIONS,
  ...FOCUS_MOTIONS,
  ...CALISTHENICS_MOTIONS,
};

/** One repetition: lifting 1.1 s, lowering 1.7 s, short stops in between. */
export const CYCLE = 3400;

/** Position in the movement at a time in milliseconds. */
export function phase(ms: number, lowersFirst = false): number {
  const [out, back] = lowersFirst ? [1700, 1100] : [1100, 1700];
  const at = ((ms % CYCLE) + CYCLE) % CYCLE;
  const ease = (x: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;
  const hold = (CYCLE - out - back) / 2;
  return at < out + hold ? ease(at / out) : 1 - ease((at - out - hold) / back);
}
