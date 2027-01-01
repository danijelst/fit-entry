// Drawings of the calisthenics exercises. See motion.ts.
import { between, dot, FLOOR, floor, LIMB, line, mix, type Motion, type Muscle, type P, person, polar, reach, type Shape, shoulderOf } from './drawing';
import { pushUp } from './moreMotions';

/** The leg on the far side of the body, bending like the near one. */
const farLeg = (hip: P, foot: P, knee: 1 | -1, toes: number): Shape[] => {
  const leg = reach(hip, foot, LIMB.thigh, LIMB.shin, knee);
  return [line('body', 7, leg.joint, leg.end), line('body', 5, leg.end, polar(leg.end, toes, 9)), line('body', 9, hip, leg.joint)];
};

/** A bar with its post behind the body, so that the legs have room in front. */
const bar = [line('gear', 3, [48, 14], [100, 14]), line('gear', 3, [48, 14], [48, FLOOR]), dot('gear', [100, 14], 3)];
const GRIP: P = [100, 16];

/** Hanging with bent knees and pulling up. */
const pull = (muscles: Muscle[], from: number, to: number): Motion['draw'] => (t) => {
  const up = mix(from, to, t);
  const hip: P = [96, mix(96, 76, up)];
  const p = person({ hip, torso: mix(90, 98, up), hand: GRIP, elbow: 1, foot: [hip[0] - 20, hip[1] + 38], knee: -1, toes: 250, muscles });
  return [floor, ...bar, ...p.legs, ...p.trunk, ...p.arm];
};

/** Straight body on the heels, face up, pulling the chest to the hands. Angles are from foot to shoulder. */
const row = (hand: P, low: number, high: number, before: Shape[], muscles: Muscle[]): Motion['draw'] => (t) => {
  const foot: P = [160, 135];
  const angle = mix(low, high, t);
  const p = person({ hip: polar(foot, angle, 59.9), torso: angle, hand, elbow: 1, foot, knee: 1, head: angle - 6, toes: 75, muscles });
  return [floor, ...before, ...p.legs, ...p.trunk, ...p.arm];
};
const table = [line('gear', 5, [66, 80], [176, 80]), line('gear', 3, [78, 80], [78, FLOOR]), line('gear', 3, [170, 80], [170, FLOOR])];

/** Upside down with the heels against a wall. The knees bend a little, or the body would not fit the picture. */
const handstand = (shoulder: (t: number) => number): Motion['draw'] => (t) => {
  const y = shoulder(t);
  const hip: P = [96, y - LIMB.torso];
  const p = person({ hip, torso: 270, hand: [100, 138], elbow: -1, foot: [80, hip[1] - 47], knee: 1, head: 276, toes: 40, muscles: ['shoulder', 'upperArm'] });
  return [floor, line('gear', 5, [72, 6], [72, FLOOR]), ...p.legs, ...p.trunk, ...p.arm];
};

export const CALISTHENICS_MOTIONS: Record<string, Motion> = {
  bodyweightSquat: {
    muscles: 'Oberschenkel und Gesäß', lowersFirst: true,
    draw: (t) => {
      const pose = { hip: between([93, 80], [72, 112], t), torso: mix(88, 60, t) };
      const p = person({ ...pose, hand: polar(shoulderOf(pose), mix(-80, 2, t), 40), elbow: 1, foot: [92, 138], knee: -1, head: mix(88, 74, t), muscles: ['thigh', 'hip'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  reverseLunge: {
    muscles: 'Oberschenkel und Gesäß', lowersFirst: true,
    draw: (t) => {
      const pose = { hip: between([106, 81], [93, 105], t), torso: mix(89, 84, t) };
      const shoulder = shoulderOf(pose);
      const p = person({ ...pose, hand: [shoulder[0] + 12, shoulder[1] + 30], elbow: 1, foot: [110, 138], knee: -1, muscles: ['thigh', 'hip'] });
      return [floor, ...farLeg(pose.hip, [mix(104, 60, t), mix(138, 134, t) - 20 * t * (1 - t)], -1, mix(0, -50, t)), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  // Only breathing moves
  wallSit: {
    muscles: 'Oberschenkel',
    draw: (t) => {
      const p = person({ hip: [78, 108], torso: mix(90, 89, t), hand: [101, 82], elbow: 1, foot: [108, 138], knee: -1, muscles: ['thigh'] });
      return [floor, line('gear', 5, [67, 30], [67, FLOOR]), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  pistolSquat: {
    muscles: 'Oberschenkel und Gesäß', lowersFirst: true,
    draw: (t) => {
      const pose = { hip: between([91, 80], [74, 115], t), torso: mix(88, 58, t) };
      const p = person({ ...pose, hand: polar(shoulderOf(pose), mix(-60, 0, t), 40), elbow: 1, foot: [92, 138], knee: -1, head: mix(88, 74, t), muscles: ['thigh', 'hip'] });
      return [floor, ...farLeg(pose.hip, polar(pose.hip, mix(-62, 2, t), 59.5), -1, mix(20, 80, t)), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  singleLegGluteBridge: {
    muscles: 'Gesäß und Rückseite der Oberschenkel',
    draw: (t) => {
      const shoulder: P = [60, 134];
      const angle = mix(0, 28, t);
      const hip = polar(shoulder, angle, LIMB.torso);
      const p = person({ hip, torso: angle + 180, hand: [100.5, 137], elbow: 1, foot: [130, 138], knee: -1, head: 178, muscles: ['hip', 'thigh'] });
      return [floor, ...p.arm, ...farLeg(hip, polar(hip, mix(40, 28, t), 59.8), -1, 100), ...p.legs, ...p.trunk];
    },
  },
  nordicCurl: {
    muscles: 'Rückseite der Oberschenkel', lowersFirst: true,
    draw: (t) => {
      const angle = mix(90, 36, t);
      const hip = polar([86, 136], angle, LIMB.thigh);
      const shoulder = shoulderOf({ hip, torso: angle });
      const p = person({ hip, torso: angle, hand: polar(shoulder, angle - 105, 20), elbow: 1, foot: [56.2, 137], knee: -1, toes: 180, muscles: ['thigh'] });
      // The edge that holds the feet down
      return [floor, line('gear', 12, [24, 121], [58, 121]), line('gear', 3, [24, 121], [24, FLOOR]), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  diamondPushUp: { muscles: 'Rückseite der Oberarme', lowersFirst: true, draw: pushUp([38, 132], [126, 138], 20, 4.5, [], ['upperArm']) },
  pseudoPlanchePushUp: { muscles: 'Schultern und Brust', lowersFirst: true, draw: pushUp([38, 132], [115, 138], 17, 5, [], ['shoulder', 'chest']) },
  chairDip: {
    muscles: 'Rückseite der Oberarme', lowersFirst: true,
    draw: (t) => {
      const p = person({ hip: [87, mix(98, 119, t)], torso: 91, hand: [74, 96], elbow: 1, foot: [132, 138], knee: -1, toes: 60, muscles: ['upperArm'] });
      return [
        floor, line('gear', 5, [42, 100], [76, 100]), line('gear', 5, [42, 100], [42, 62]), line('gear', 3, [44, 100], [44, FLOOR]), line('gear', 3, [73, 100], [73, FLOOR]),
        ...p.legs, ...p.trunk, ...p.arm,
      ];
    },
  },
  pikePushUp: {
    muscles: 'Schultern und Oberarme', lowersFirst: true,
    draw: (t) => {
      const foot: P = [46, 132];
      const hip = polar(foot, mix(60, 50, t), 59.8);
      const torso = mix(-42, -50, t);
      const p = person({ hip, torso, hand: [129, 138], elbow: 1, foot, knee: -1, head: mix(-50, -40, t), toes: 290, muscles: ['shoulder', 'upperArm'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  // Only breathing moves
  wallHandstand: { muscles: 'Schultern und Oberarme', draw: handstand((t) => mix(98, 97.2, t)) },
  handstandPushUp: { muscles: 'Schultern und Oberarme', lowersFirst: true, draw: handstand((t) => mix(98, 114, t)) },
  tableRow: { muscles: 'Rücken und Oberarme', draw: row([68, 84], 175, 161, table, ['chest', 'upperArm']) },
  underhandTableRow: { muscles: 'Vorderseite der Oberarme', draw: row([68, 84], 175, 161, table, ['upperArm']) },
  invertedRow: {
    muscles: 'Rücken und Oberarme',
    draw: row([72, 66], 162, 150, [line('gear', 3, [72, 64], [72, FLOOR]), dot('gear', [72, 64], 4)], ['chest', 'upperArm']),
  },
  // Lying face down, seen from above
  reverseSnowAngel: {
    muscles: 'Oberer Rücken und hintere Schultern', lowersFirst: true,
    draw: (t) => [
      line('gear', 1.5, [14, 42], [186, 42], [186, 108], [14, 108], [14, 42]),
      ...([-1, 1] as const).flatMap((s) => [
        line('body', 7, [55, 75 + s * 9], [26, 75 + s * 10]), line('body', 9, [85, 75 + s * 6], [55, 75 + s * 9]),
      ]),
      line('body', 16, [88, 75], [108, 75]), line('muscle', 16, [108, 75], [122, 75]), dot('head', [142, 75], 9),
      ...([-1, 1] as const).flatMap((s) => {
        const shoulder: P = [122, 75 + s * 12];
        const angle = -s * mix(12, 168, t);
        const elbow = polar(shoulder, angle, LIMB.upperArm);
        return [line('body', 5.5, elbow, polar(elbow, angle, LIMB.forearm)), line('body', 6.5, shoulder, elbow), dot('muscle', shoulder, 6)];
      }),
    ],
  },
  // Only breathing moves
  hollowHold: {
    muscles: 'Bauch',
    draw: (t) => {
      const pose = { hip: [98, 133] as P, torso: mix(164, 162.5, t) };
      const legs = mix(15, 16.5, t);
      const p = person({ ...pose, hand: polar(shoulderOf(pose), 158, 40.9), elbow: 1, foot: polar(pose.hip, legs, 59.9), knee: -1, head: 156, toes: legs + 20, muscles: ['core'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  vUp: {
    muscles: 'Bauch',
    draw: (t) => {
      const pose = { hip: [98, 133] as P, torso: mix(178, 124, t) };
      const legs = mix(4, 56, t);
      const p = person({ ...pose, hand: polar(shoulderOf(pose), mix(174, 16, t), 40.9), elbow: 1, foot: polar(pose.hip, legs, 59.9), knee: -1, toes: legs + 30, muscles: ['core'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  mountainClimber: {
    muscles: 'Bauch',
    draw: (t) => {
      const straight: P = [38, 132];
      const bent: P = [88, 128];
      const hip = polar(straight, 20, 59.7);
      const p = person({ hip, torso: 20, hand: [134, 138], elbow: 1, foot: between(straight, bent, t), knee: -1, head: 28, toes: 290, muscles: ['core'] });
      return [floor, ...farLeg(hip, between(bent, straight, t), -1, 290), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  negativePullUp: { muscles: 'Rücken und Oberarme', lowersFirst: true, draw: pull(['chest', 'upperArm'], 1, 0) },
  chinUp: { muscles: 'Rücken und Vorderseite der Oberarme', draw: pull(['chest', 'upperArm'], 0, 1) },
  // Only breathing moves
  deadHang: { muscles: 'Unterarme', draw: pull(['forearm'], 0, 0.04) },
  hangingLegRaise: {
    muscles: 'Bauch',
    draw: (t) => {
      const hip: P = [97, 96];
      const angle = mix(-100, 4, t);
      const p = person({ hip, torso: mix(90, 95, t), hand: GRIP, elbow: 1, foot: polar(hip, angle, mix(41, 59.5, t)), knee: -1, toes: angle + 30, muscles: ['core'] });
      return [floor, ...bar, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  // Only breathing moves
  lSit: {
    muscles: 'Bauch',
    draw: (t) => {
      const hip: P = [84, mix(111, 110, t)];
      const p = person({ hip, torso: 92, hand: [88, 110], elbow: 1, foot: polar(hip, mix(1, 3, t), 59.8), knee: -1, toes: 50, muscles: ['core'] });
      return [floor, line('gear', 4, [66, 114], [110, 114]), line('gear', 3, [71, 114], [71, FLOOR]), line('gear', 3, [105, 114], [105, FLOOR]), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  // Only breathing moves
  tuckFrontLever: {
    muscles: 'Rücken',
    draw: (t) => {
      const shoulder: P = [86, 54];
      const hip = polar(shoulder, mix(-3, -1, t), LIMB.torso);
      const p = person({ hip, torso: 180 + mix(-3, -1, t), hand: GRIP, elbow: 1, foot: [hip[0] + 11, hip[1] - 20], knee: -1, toes: 20, muscles: ['chest'] });
      return [floor, ...bar, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
};
