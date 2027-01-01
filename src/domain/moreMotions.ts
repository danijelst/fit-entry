// Drawings of the exercises beyond the first plan. See motion.ts.
import {
  between, dot, dumbbell, FLOOR, floor, LIMB, line, mix, type Motion, type Muscle, type P, person, plate, polar, reach, type Shape, shoulderOf,
} from './drawing';

export const STAND = { hip: [95, 80] as P, foot: [95, 138] as P, knee: -1 as const };
export const SEAT = { hip: [88, 106] as P, foot: [122, 138] as P, knee: -1 as const };
export const stool = [line('gear', 5, [74, 116], [108, 116]), line('gear', 2.5, [90, 116], [90, FLOOR])];

/** Lying on a flat bench and pressing up. */
const benchPress = (muscles: string, weight: (at: P) => Shape[], low: P, chest: boolean): Motion => ({
  muscles, lowersFirst: true,
  draw: (t) => {
    const p = person({ hip: [118, 88], torso: 180, hand: between([80, 49], low, t), elbow: 1, foot: [146, 138], knee: -1, muscles: chest ? ['chest', 'upperArm'] : ['upperArm'] });
    return [
      floor, line('gear', 5, [48, 98], [126, 98]), line('gear', 2.5, [60, 98], [60, FLOOR]), line('gear', 2.5, [116, 98], [116, FLOOR]),
      ...p.legs, ...p.trunk, ...p.arm, ...weight(p.hand),
    ];
  },
});

/** The upper arm stays, only the forearm turns. */
export const curl = (pose: { hip: P; foot: P; knee: 1 | -1 }, from: number, to: number, before: Shape[], weight: (at: P, angle: number) => Shape[], muscles: Muscle[] = ['upperArm']): Motion['draw'] => (t) => {
  const elbow = polar(shoulderOf({ hip: pose.hip, torso: 88 }), -94, LIMB.upperArm);
  const p = person({ ...pose, torso: 88, hand: polar(elbow, mix(from, to, t), LIMB.forearm), elbow: 1, muscles });
  return [floor, ...before, ...p.legs, ...p.trunk, ...p.arm, ...weight(p.hand, mix(from, to, t))];
};

/** Straight body between hands and feet. Angles are from foot to shoulder. */
export const pushUp = (foot: P, hand: P, up: number, down: number, before: Shape[], muscles: Muscle[] = ['chest', 'upperArm']): Motion['draw'] => (t) => {
  const angle = mix(up, down, t);
  const p = person({ hip: polar(foot, angle, 59.9), torso: angle, hand, elbow: 1, foot, knee: 1, head: angle + 8, toes: 290, muscles });
  return [floor, ...before, ...p.legs, ...p.trunk, ...p.arm];
};

/** Almost straight arms swing in front of the body, with the pulley behind it. */
const cableFly = (from: number, to: number, pulley: P): Motion['draw'] => (t) => {
  const pose = { ...STAND, torso: 82 };
  const p = person({ ...pose, hand: polar(shoulderOf(pose), mix(from, to, t), 39), elbow: 1, muscles: ['chest'] });
  return [floor, line('gear', 3, [28, 10], [28, FLOOR]), dot('gear', pulley, 4), line('gear', 1.5, p.hand, pulley), ...p.legs, ...p.trunk, ...p.arm, dot('weight', p.hand, 4)];
};

/** Lying with the head beyond the edge of the bench. Only the head moves. */
const neckMove = (hip: P, foot: P, hand: P, bench: [number, number], low: number, high: number): Motion['draw'] => (t) => {
  const head = mix(low, high, t);
  const p = person({ hip, torso: 180, hand, elbow: 1, foot, knee: -1, head, muscles: [] });
  const shoulder = shoulderOf({ hip, torso: 180 });
  return [
    floor, line('gear', 5, [bench[0], 98], [bench[1], 98]), line('gear', 2.5, [bench[0] + 8, 98], [bench[0] + 8, FLOOR]), line('gear', 2.5, [bench[1] - 8, 98], [bench[1] - 8, FLOOR]),
    ...p.legs, ...p.trunk, ...p.arm, line('muscle', 7, polar(shoulder, head, 4), polar(shoulder, head, 9)),
  ];
};

/** Standing, seen from the front: legs, trunk and head. */
export const front = [
  ...([-1, 1] as const).flatMap((s) => [line('body', 9, [100 + s * 6, 84], [100 + s * 9, 112]), line('body', 7, [100 + s * 9, 112], [100 + s * 11, 138])]),
  line('body', 14, [100, 54], [100, 82]), line('body', 8, [92, 51], [108, 51]),
];

/** Standing on one leg in front and one behind. */
const splitSquat = (top: P, bottom: P, front: P, back: P, before: Shape[]): Motion['draw'] => (t) => {
  const hip = between(top, bottom, t);
  const torso = mix(88, 82, t);
  const rear = reach(hip, back, LIMB.thigh, LIMB.shin, -1);
  const shoulder = shoulderOf({ hip, torso });
  const p = person({ hip, torso, hand: [shoulder[0] + 1, shoulder[1] + 40.4], elbow: 1, foot: front, knee: -1, muscles: ['thigh', 'hip'] });
  return [
    floor, ...before, line('body', 7, rear.joint, rear.end), line('body', 5, rear.end, polar(rear.end, 310, 7)), line('body', 9, hip, rear.joint),
    ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand),
  ];
};

const pullUpBar = [line('gear', 3, [100, 14], [152, 14]), line('gear', 3, [152, 14], [152, FLOOR]), dot('gear', [100, 14], 3)];
/** The heel moves around the ball of the foot. */
export const heel = (ball: P, t: number) => {
  const angle = mix(184, 130, t);
  return { foot: polar(ball, angle, 9), toes: angle - 180 };
};
export const step = (x: number) => line('gear', 5, [x - 5, 140], [x + 22, 140]);

export const MORE_MOTIONS: Record<string, Motion> = {
  pushUp: {
    muscles: 'Brust und Oberarme', lowersFirst: true,
    draw: pushUp([38, 132], [134, 138], 20, 4.5, []),
  },
  declinePushUp: {
    muscles: 'Obere Brust und Oberarme', lowersFirst: true,
    draw: pushUp([38, 106], [136, 138], 4.6, -10, [line('gear', 6, [18, 117], [46, 117]), line('gear', 3, [23, 117], [23, FLOOR]), line('gear', 3, [41, 117], [41, FLOOR])]),
  },
  inclinePushUp: {
    muscles: 'Untere Brust und Oberarme', lowersFirst: true,
    draw: pushUp([38, 132], [127, 112], 36, 20, [line('gear', 6, [119, 117], [154, 117]), line('gear', 3, [124, 117], [124, FLOOR]), line('gear', 3, [149, 117], [149, FLOOR])]),
  },
  lowToHighFly: { muscles: 'Obere Brust', draw: cableFly(-88, 12, [28, 132]) },
  highToLowFly: { muscles: 'Untere Brust', draw: cableFly(16, -66, [28, 16]) },
  declineBenchPress: {
    muscles: 'Untere Brust und Oberarme', lowersFirst: true,
    draw: (t) => {
      const p = person({ hip: [116, 84], torso: 200, hand: between([80, 59], [88, 86], t), elbow: 1, foot: [148, 114], knee: -1, muscles: ['chest', 'upperArm'] });
      return [
        floor, line('gear', 5, [58, 115], [118, 94]), line('gear', 2.5, [66, 112], [66, FLOOR]), line('gear', 2.5, [114, 96], [114, FLOOR]), line('gear', 2.5, [118, 94], [136, 106]),
        ...p.legs, dot('gear', [140, 113], 4), ...p.trunk, ...p.arm, ...plate(p.hand),
      ];
    },
  },
  // Seen from the front
  shrug: {
    muscles: 'Nacken',
    draw: (t) => {
      const y = mix(53, 45, t);
      return [
        floor, ...front,
        ...([-1, 1] as const).flatMap((s) => {
          const shoulder: P = [100 + s * 13, y];
          const elbow: P = [100 + s * 17, y + 20.6];
          const hand: P = [100 + s * 18, y + 40.6];
          return [line('muscle', 7, [100 + s * 3, 42], [100 + s * 11, y - 1]), line('body', 5.5, elbow, hand), line('body', 6.5, shoulder, elbow), ...dumbbell(hand)];
        }),
        dot('head', [100, 28], 9),
      ];
    },
  },
  // Seen from the front
  uprightRow: {
    muscles: 'Nacken und Schultern',
    draw: (t) => {
      const y = mix(88, 56, t);
      return [
        floor, ...front, ...([-1, 1] as const).map((s) => line('muscle', 7, [100 + s * 3, 42], [100 + s * 11, 49])), dot('head', [100, 28], 9),
        line('gear', 2.5, [62, y], [138, y]), ...([-1, 1] as const).map((s) => line('weight', 5, [100 + s * 36, y - 9], [100 + s * 36, y + 9])),
        ...([-1, 1] as const).flatMap((s) => {
          const shoulder: P = [100 + s * 13, 51];
          const arm = reach(shoulder, [100 + s * 16, y], LIMB.upperArm, LIMB.forearm, s === 1 ? -1 : 1);
          return [line('body', 5.5, arm.joint, arm.end), line('body', 6.5, shoulder, arm.joint), dot('muscle', shoulder, 6)];
        }),
      ];
    },
  },
  neckCurl: { muscles: 'Vorderer Nacken', draw: neckMove([116, 88], [146, 138], [104, 81], [74, 126], 196, 146) },
  neckExtension: { muscles: 'Hinterer Nacken', draw: neckMove([112, 88], [171.5, 91], [92, 112], [72, 176], 216, 172) },
  dips: {
    muscles: 'Brust und Rückseite der Oberarme', lowersFirst: true,
    draw: (t) => {
      const hip: P = [mix(98, 94, t), mix(75, 94.5, t)];
      const p = person({ hip, torso: mix(88, 74, t), hand: [100, 75], elbow: 1, foot: [hip[0] - 22, hip[1] + 36], knee: -1, toes: 250, muscles: ['chest', 'upperArm'] });
      return [floor, line('gear', 4, [80, 79], [144, 79]), line('gear', 3, [136, 79], [136, FLOOR]), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  dumbbellBenchPress: benchPress('Brust und Oberarme', dumbbell, [86, 80], true),
  closeGripBenchPress: benchPress('Rückseite der Oberarme', plate, [92, 76], false),
  // Seen from the front
  butterfly: {
    muscles: 'Brust',
    draw: (t) => [
      floor, line('gear', 26, [100, 50], [100, 92]), line('gear', 5, [82, 102], [118, 102]), line('gear', 3, [100, 102], [100, FLOOR]),
      ...([-1, 1] as const).flatMap((s) => [line('body', 9, [100 + s * 6, 94], [100 + s * 13, 100]), line('body', 7, [100 + s * 13, 100], [100 + s * 14, 138])]),
      line('body', 14, [100, 60], [100, 92]), line('muscle', 14, [96, 63], [104, 63]), line('muscle', 12, [97, 70], [103, 70]), dot('head', [100, 37], 9),
      ...([-1, 1] as const).flatMap((s) => {
        const elbow: P = [100 + s * mix(36, 17, t), 65];
        const hand: P = [elbow[0] + s, 45];
        return [
          line('gear', 4, [elbow[0] + s * 6, 41], [elbow[0] + s * 6, 68]),
          line('body', 5.5, elbow, hand), line('body', 6.5, [100 + s * 12, 58], elbow),
        ];
      }),
    ],
  },
  pullUp: {
    muscles: 'Rücken und Oberarme',
    draw: (t) => {
      const hip: P = [96, mix(96, 76, t)];
      const p = person({ hip, torso: mix(90, 98, t), hand: [100, 16], elbow: 1, foot: [hip[0] - 20, hip[1] + 38], knee: -1, toes: 250, muscles: ['chest', 'upperArm'] });
      return [floor, ...pullUpBar, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  barbellRow: {
    muscles: 'Rücken und Oberarme',
    draw: (t) => {
      const p = person({ hip: [78, 84], torso: 25, hand: between([115, 107], [98, 84], t), elbow: 1, foot: [94, 138], knee: -1, head: 34, muscles: ['chest', 'upperArm'] });
      return [floor, ...p.legs, ...p.trunk, ...plate(p.hand), ...p.arm];
    },
  },
  deadlift: {
    muscles: 'Rücken, Gesäß und Oberschenkel',
    draw: (t) => {
      const pose = { hip: between([69, 109], [95, 80], t), torso: mix(35, 88, t) };
      const p = person({ ...pose, hand: [mix(101, 102, t), shoulderOf(pose)[1] + 40.4], elbow: 1, foot: [95, 138], knee: -1, head: mix(45, 88, t), muscles: ['core', 'thigh', 'hip'] });
      return [floor, ...p.legs, ...p.trunk, ...plate(p.hand), ...p.arm];
    },
  },
  superman: {
    muscles: 'Unterer Rücken und Gesäß',
    draw: (t) => {
      const pose = { hip: [94, 134] as P, torso: mix(2, 20, t) };
      const legs = mix(179, 164, t);
      const p = person({ ...pose, hand: polar(shoulderOf(pose), pose.torso - 2, 40), elbow: 1, foot: polar(pose.hip, legs, 59.8), knee: 1, head: pose.torso + 10, toes: legs, muscles: ['core', 'hip'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  frontRaise: {
    muscles: 'Schultern',
    draw: (t) => {
      const pose = { ...STAND, torso: 89 };
      const p = person({ ...pose, hand: polar(shoulderOf(pose), mix(-84, 2, t), 40), elbow: 1, muscles: ['shoulder'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand)];
    },
  },
  facePull: {
    muscles: 'Hintere Schultern und oberer Rücken',
    draw: (t) => {
      const p = person({ ...STAND, hip: [88, 80], foot: [90, 138], torso: mix(91, 95, t), hand: between([127, 42], [92, 27], t), elbow: -1, muscles: ['chest', 'shoulder'] });
      return [floor, line('gear', 3, [172, 14], [172, FLOOR]), dot('gear', [172, 34], 4), line('gear', 1.5, p.hand, [172, 34]), ...p.legs, ...p.trunk, ...p.arm, dot('weight', p.hand, 3)];
    },
  },
  // Bent over, seen from the front
  reverseFly: {
    muscles: 'Hintere Schultern und oberer Rücken',
    draw: (t) => [
      floor,
      ...([-1, 1] as const).flatMap((s) => [line('body', 9, [100 + s * 6, 78], [100 + s * 10, 110]), line('body', 7, [100 + s * 10, 110], [100 + s * 11, 138])]),
      line('body', 18, [100, 66], [100, 78]), line('muscle', 9, [89, 66], [111, 66]), dot('head', [100, 57], 9),
      ...([-1, 1] as const).flatMap((s) => {
        const at = (from: P, angle: number, length: number): P => {
          const q = polar(from, angle, length);
          return [from[0] + s * (q[0] - from[0]), q[1]];
        };
        const shoulder: P = [100 + s * 13, 67];
        const angle = mix(-80, 0, t);
        const elbow = at(shoulder, angle, LIMB.upperArm);
        const hand = at(elbow, angle - 8, LIMB.forearm);
        return [line('body', 5.5, elbow, hand), line('body', 6.5, shoulder, elbow), dot('muscle', shoulder, 6), ...dumbbell(hand)];
      }),
    ],
  },
  barbellCurl: { muscles: 'Vorderseite der Oberarme', draw: curl(STAND, -76, 58, [], plate) },
  dumbbellCurl: { muscles: 'Vorderseite der Oberarme', draw: curl(SEAT, -76, 58, stool, dumbbell) },
  cableCurl: {
    muscles: 'Vorderseite der Oberarme',
    draw: curl(STAND, -62, 58, [line('gear', 3, [166, 20], [166, FLOOR]), dot('gear', [166, 134], 4)], (at) => [line('gear', 1.5, at, [166, 134]), dot('weight', at, 4)]),
  },
  tricepsPushdown: {
    muscles: 'Rückseite der Oberarme',
    draw: curl(STAND, 42, -78, [line('gear', 3, [118, 10], [156, 10]), line('gear', 3, [156, 10], [156, FLOOR]), dot('gear', [118, 10], 4)], (at) => [line('gear', 1.5, at, [118, 10]), dot('weight', at, 4)]),
  },
  overheadTriceps: {
    muscles: 'Rückseite der Oberarme', lowersFirst: true,
    draw: (t) => {
      const elbow = polar(shoulderOf({ hip: SEAT.hip, torso: 90 }), 66, LIMB.upperArm);
      const p = person({ ...SEAT, torso: 90, hand: polar(elbow, mix(92, 212, t), LIMB.forearm), elbow: 1, muscles: ['upperArm'] });
      return [floor, ...stool, ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand)];
    },
  },
  crunch: {
    muscles: 'Bauch',
    draw: (t) => {
      const pose = { hip: [100, 133] as P, torso: mix(178, 150, t) };
      const p = person({ ...pose, hand: polar(shoulderOf(pose), pose.torso - 32, 19), elbow: 1, foot: [136, 138], knee: -1, head: pose.torso - 6, muscles: ['core'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  cableCrunch: {
    muscles: 'Bauch',
    draw: (t) => {
      const pose = { hip: [88, 105] as P, torso: mix(80, 22, t) };
      const shoulder = shoulderOf(pose);
      const p = person({ ...pose, hand: polar(shoulder, pose.torso - 38, 18), elbow: 1, foot: [64, 137], knee: -1, head: pose.torso - 10, toes: 180, muscles: ['core'] });
      return [
        floor, line('gear', 3, [140, 8], [172, 8]), line('gear', 3, [172, 8], [172, FLOOR]), dot('gear', [140, 8], 4), line('gear', 1.5, p.hand, [140, 8]),
        ...p.legs, ...p.trunk, ...p.arm, dot('weight', p.hand, 3),
      ];
    },
  },
  bicycleCrunch: {
    muscles: 'Seitlicher und oberer Bauch',
    draw: (t) => {
      const pose = { hip: [92, 133] as P, torso: 154 };
      const bent: P = [106, 106];
      const straight: P = [149, 121];
      const far = reach(pose.hip, between(straight, bent, t), LIMB.thigh, LIMB.shin, -1);
      const p = person({ ...pose, hand: polar(shoulderOf(pose), 122, 19), elbow: 1, foot: between(bent, straight, t), knee: -1, head: 146, toes: 60, muscles: ['core'] });
      return [floor, line('body', 7, far.joint, far.end), line('body', 9, pose.hip, far.joint), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  // Seen from the front
  sideBend: {
    muscles: 'Seitlicher Bauch',
    draw: (t) => {
      const hip: P = [100, 82];
      const angle = mix(64, 94, t);
      const neck = polar(hip, angle, 32);
      const right = polar(neck, angle - 90, 13);
      const left = polar(neck, angle + 90, 13);
      const support = reach(left, [89, 84], LIMB.upperArm, LIMB.forearm, 1);
      const hand: P = [right[0] + 1, right[1] + 40];
      return [
        floor, ...front.slice(0, 4), line('body', 14, between(hip, neck, 0.5), neck), line('muscle', 14, hip, between(hip, neck, 0.5)), line('body', 8, left, right),
        dot('head', polar(hip, angle, 53), 9), line('body', 5.5, support.joint, support.end), line('body', 6.5, left, support.joint),
        line('body', 6, right, hand), ...dumbbell(hand),
      ];
    },
  },
  // Seen from the front: only breathing moves
  sidePlank: {
    muscles: 'Seitlicher Bauch und Rumpf',
    draw: (t) => {
      const foot: P = [40, 135];
      const angle = mix(10.5, 11.5, t);
      const hip = polar(foot, angle, 60);
      const shoulder = polar(hip, angle, LIMB.torso);
      const elbow: P = [shoulder[0], 137.5];
      return [
        floor, line('body', 5, foot, [42, 128]), line('body', 7, foot, between(foot, hip, 0.5)), line('body', 9, between(foot, hip, 0.5), hip),
        line('body', 6.5, shoulder, elbow), line('body', 6, elbow, [elbow[0] + 7, 138]),
        line('muscle', 12, hip, between(hip, shoulder, 0.55)), line('body', 12, between(hip, shoulder, 0.55), shoulder), dot('head', polar(shoulder, angle + 4, 17), 9),
        line('body', 6.5, shoulder, polar(shoulder, 92, LIMB.upperArm)), line('body', 5.5, polar(shoulder, 92, LIMB.upperArm), polar(shoulder, 92, 40)),
      ];
    },
  },
  hangingKneeRaise: {
    muscles: 'Bauch',
    draw: (t) => {
      const p = person({ hip: [97, 96], torso: mix(90, 94, t), hand: [100, 16], elbow: 1, foot: between([84, 136], [122, 120], t), knee: -1, toes: mix(260, 300, t), muscles: ['core'] });
      return [floor, ...pullUpBar, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  hipThrust: {
    muscles: 'Gesäß und Oberschenkel',
    draw: (t) => {
      const shoulder: P = [62, 97];
      const angle = mix(-49, -2, t);
      const hip = polar(shoulder, angle, LIMB.torso);
      const bar: P = [hip[0] + 3, hip[1] - 9];
      const p = person({ hip, torso: angle + 180, hand: [bar[0] - 5, bar[1]], elbow: 1, foot: [132, 138], knee: -1, head: mix(138, 172, t), muscles: ['hip', 'thigh'] });
      return [floor, line('gear', 7, [36, 108], [66, 108]), line('gear', 3, [41, 108], [41, FLOOR]), line('gear', 3, [61, 108], [61, FLOOR]), ...plate(bar), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  gluteBridge: {
    muscles: 'Gesäß und Rückseite der Oberschenkel',
    draw: (t) => {
      const shoulder: P = [60, 134];
      const angle = mix(0, 28, t);
      const p = person({ hip: polar(shoulder, angle, LIMB.torso), torso: angle + 180, hand: [100.5, 137], elbow: 1, foot: [130, 138], knee: -1, head: 178, muscles: ['hip', 'thigh'] });
      return [floor, ...p.arm, ...p.legs, ...p.trunk];
    },
  },
  lunge: { muscles: 'Oberschenkel und Gesäß', lowersFirst: true, draw: splitSquat([94, 88], [95, 105], [124, 138], [64, 134], []) },
  bulgarianSplitSquat: {
    muscles: 'Oberschenkel und Gesäß', lowersFirst: true,
    draw: splitSquat([94, 86], [88, 105], [112, 138], [56, 106], [line('gear', 6, [36, 116], [68, 116]), line('gear', 3, [41, 116], [41, FLOOR]), line('gear', 3, [63, 116], [63, FLOOR])]),
  },
  legExtension: {
    muscles: 'Vorderseite der Oberschenkel',
    draw: (t) => {
      const hip: P = [80, 92];
      const knee: P = [110, 92];
      const angle = mix(-100, -6, t);
      const foot = polar(knee, angle, LIMB.shin - 0.2);
      const p = person({ hip, torso: 100, hand: [88, 95], elbow: 1, foot, knee: -1, toes: angle + 80, muscles: ['thigh'] });
      return [
        floor, line('gear', 5, [66, 102], [106, 102]), line('gear', 5, [66, 100], [58, 54]), line('gear', 3, [84, 102], [84, FLOOR]),
        line('gear', 2.5, [108, 101], polar(knee, angle - 14, 27)), ...p.legs, ...p.trunk, ...p.arm, dot('weight', polar(foot, angle + 90, 7), 5),
      ];
    },
  },
  gobletSquat: {
    muscles: 'Oberschenkel und Gesäß', lowersFirst: true,
    draw: (t) => {
      const pose = { hip: between([93, 80], [74, 112], t), torso: mix(88, 66, t) };
      const shoulder = shoulderOf(pose);
      const p = person({ ...pose, hand: [shoulder[0] + 14, shoulder[1] + 9], elbow: 1, foot: [92, 138], knee: -1, head: mix(88, 76, t), muscles: ['thigh', 'hip'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand)];
    },
  },
  standingCalfRaise: {
    muscles: 'Waden',
    draw: (t) => {
      const { foot, toes } = heel([102, 135], t);
      const pose = { hip: [foot[0], foot[1] - 59.5] as P, torso: 90 };
      const p = person({ ...pose, hand: [foot[0] + 3, shoulderOf(pose)[1] + 40.4], elbow: 1, foot, toes, knee: -1, muscles: ['calf'] });
      return [floor, step(102), ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand)];
    },
  },
  seatedCalfRaise: {
    muscles: 'Waden',
    draw: (t) => {
      const { foot, toes } = heel([113, 135], t);
      const hip: P = [78, 108];
      const { joint: knee } = reach(hip, foot, LIMB.thigh, LIMB.shin, -1);
      const p = person({ hip, torso: 88, hand: [knee[0] - 8, knee[1] - 7], elbow: 1, foot, toes, knee: -1, muscles: ['calf'] });
      return [floor, step(113), line('gear', 5, [62, 118], [94, 118]), line('gear', 2.5, [78, 118], [78, FLOOR]), ...plate([knee[0] - 3, knee[1] - 17]), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  // On the leg press, only the ankle moves
  calfPress: {
    muscles: 'Waden',
    draw: (t) => {
      const hip: P = [68, 114];
      const toes = mix(140, 78, t);
      const sled = polar(hip, 40, 61 + Math.cos(((toes - 40) * Math.PI) / 180) * 9);
      const p = person({ hip, torso: 128, hand: [80, 126], elbow: 1, foot: polar(hip, 40, 57), knee: -1, head: 118, toes, muscles: ['calf'] });
      return [
        floor, line('gear', 6, [32, 78], [62, 124]), line('gear', 6, [62, 124], [84, 128]), line('gear', 2.5, [60, 124], [54, FLOOR]),
        line('gear', 2.5, [92, FLOOR], [182, 66]), line('gear', 5, polar(sled, 130, 18), polar(sled, 310, 35)), line('gear', 3, sled, polar(sled, 40, 20)),
        ...p.legs, ...p.trunk, ...p.arm, ...plate(polar(sled, 40, 20)),
      ];
    },
  },
};
