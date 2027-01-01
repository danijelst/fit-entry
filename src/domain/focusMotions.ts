// Drawings of the exercises that aim at one part within a muscle group. See motion.ts.
import {
  curl, front, heel, SEAT, STAND, step, stool,
} from './moreMotions';
import {
  between, dot, dumbbell, FLOOR, floor, LIMB, line, mix, type Motion, type P, person, plate, polar, reach, type Shape, shoulderOf,
} from './drawing';

const SIDES = [-1, 1] as const;
/** Upright tower with a pulley. */
const tower = (x: number, y: number): Shape[] => [line('gear', 3, [x, 10], [x, FLOOR]), dot('gear', [x, y], 4)];
const cable = (at: P, pulley: P): Shape[] => [line('gear', 1.5, at, pulley), dot('weight', at, 4)];
/** A dumbbell held with the thumb up, seen from its long side. */
const upright = (at: P, angle: number): Shape[] => {
  const [a, b] = [polar(at, angle + 90, 8), polar(at, angle - 90, 8)];
  return [line('weight', 3, a, b), dot('weight', a, 4), dot('weight', b, 4)];
};
/** Where the hand ends up for an upper arm and a forearm with these directions. */
const handAt = (shoulder: P, upper: number, fore: number) => polar(polar(shoulder, upper, LIMB.upperArm), fore, LIMB.forearm);
/** An arm hanging at the side, seen from the front. */
const hanging = (s: 1 | -1): Shape[] => [line('body', 5.5, [100 + s * 17, 71], [100 + s * 18, 90]), line('body', 6.5, [100 + s * 13, 51], [100 + s * 17, 71])];
/** A hand on the hip, seen from the front. */
const onHip = (s: 1 | -1): Shape[] => [line('body', 5.5, [100 + s * 27, 67], [100 + s * 10, 78]), line('body', 6.5, [100 + s * 13, 51], [100 + s * 27, 67])];
const face = dot('head', [100, 28], 9);

/** Lying face down on an inclined bench. */
const prone = { hip: [84, 98] as P, torso: 35, foot: [56, 138] as P, knee: 1 as const, head: 42 };
const incline = [line('gear', 5, [82, 111], [121, 84]), line('gear', 3, [100, 99], [100, FLOOR]), line('gear', 3, [84, FLOOR], [116, FLOOR])];

/** Seated from the front, the knees move apart or together against pads. */
const kneeMachine = (from: number, to: number, pads: 1 | -1, hip: boolean): Motion['draw'] => (t) => [
  floor, line('gear', 26, [100, 50], [100, 92]), line('gear', 5, [82, 104], [118, 104]), line('gear', 3, [100, 104], [100, FLOOR]),
  ...SIDES.flatMap((s) => {
    const x = mix(from, to, t);
    const knee: P = [100 + s * x, 106];
    const pad = knee[0] + s * pads * 8;
    return [
      line('body', 7, knee, [knee[0] + s * 2, 137]), line(hip ? 'body' : 'muscle', 9, [100 + s * 6, 95], knee),
      line('gear', 4, [pad, 98], [pad, 114]),
    ];
  }),
  line('body', 14, [100, 60], [100, 92]), ...(hip ? SIDES.map((s) => dot('muscle', [100 + s * 8, 92], 6)) : []),
  line('body', 8, [92, 58], [108, 58]), dot('head', [100, 37], 9),
  ...SIDES.flatMap((s) => [line('body', 5.5, [100 + s * 19, 77], [100 + s * 17, 97]), line('body', 6.5, [100 + s * 13, 58], [100 + s * 19, 77])]),
];

/** Standing on one leg from the front, the other leg swings sideways on a cable. */
const sideLeg = (from: number, to: number, pulley: P, hip: boolean): Motion['draw'] => (t) => {
  const angle = mix(from, to, t);
  const top: P = [106, 84];
  const foot = polar(top, angle, 53);
  return [
    floor, ...tower(pulley[0], pulley[1]), ...front.slice(0, 2), ...front.slice(4), face, ...onHip(-1), ...onHip(1),
    line('gear', 1.5, foot, pulley), line('body', 7, polar(top, angle, 27), foot), line(hip ? 'body' : 'muscle', 9, top, polar(top, angle, 27)),
    ...(hip ? [dot('muscle', [107, 82], 6.5)] : []), dot('weight', foot, 4.5),
  ];
};

/** Lying on the side, seen from the front. */
const sideLying = (head: number, leg: number): Shape[] => {
  const hip: P = [98, 131];
  const shoulder: P = [138, 129];
  return [
    floor, line('body', 7, [68, 134], [40, 137]), line('body', 9, hip, [68, 134]),
    line('body', 7, polar(hip, leg, 30), polar(hip, leg, 58)), line('body', 9, hip, polar(hip, leg, 30)),
    line('body', 12, hip, shoulder), dot('head', polar(shoulder, head, 17), 9),
  ];
};

/** The forearm rests or stays still, only the hand turns. */
const wrist = (
  pose: { hip: P; torso: number; foot: P; knee: 1 | -1 }, upper: number, fore: number, from: number, to: number, before: Shape[], weight: (at: P) => Shape[],
): Motion['draw'] => (t) => {
  const p = person({ ...pose, hand: handAt(shoulderOf(pose), upper, fore), elbow: 1, muscles: ['forearm'] });
  const grip = polar(p.hand, mix(from, to, t), 9);
  return [floor, ...before, ...p.legs, ...p.trunk, line('body', 5, p.hand, grip), ...p.arm, ...weight(grip)];
};
const DESK = { ...SEAT, torso: 80 };
const desk = [...stool, line('gear', 4, [98, 93], [116, 93]), line('gear', 3, [107, 93], [107, FLOOR])];

export const FOCUS_MOTIONS: Record<string, Motion> = {
  arnoldPress: {
    muscles: 'Schultern und Oberarme',
    draw: (t) => {
      const p = person({ ...SEAT, torso: 90, hand: between([106, 56], [92, 26], t), elbow: 1, muscles: ['shoulder', 'upperArm'] });
      return [floor, ...stool, line('gear', 5, [77, 112], [77, 66]), ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand)];
    },
  },
  // Seen from the front
  cableLateralRaise: {
    muscles: 'Seitliche Schulter',
    draw: (t) => {
      const shoulder: P = [113, 51];
      const elbow = polar(shoulder, mix(-94, -2, t), LIMB.upperArm);
      const hand = polar(elbow, mix(-98, 4, t), LIMB.forearm);
      return [
        floor, ...tower(28, 134), ...front, face, ...onHip(-1), ...cable(hand, [28, 134]),
        line('body', 5.5, elbow, hand), line('body', 6.5, shoulder, elbow), dot('muscle', shoulder, 6.5),
      ];
    },
  },
  // Seen from the front: each hand pulls the cable of the other side
  cableReverseFly: {
    muscles: 'Hintere Schultern',
    draw: (t) => [
      floor, ...tower(20, 16), ...tower(180, 16), ...front, face,
      ...SIDES.flatMap((s) => {
        const shoulder: P = [100 + s * 13, 51];
        const hand: P = [100 + s * mix(-9, 49, t), mix(42, 70, t)];
        const elbow = between(shoulder, hand, 0.51);
        return [...cable(hand, [100 - s * 80, 16]), line('body', 5.5, elbow, hand), line('body', 6.5, shoulder, elbow), dot('muscle', shoulder, 6.5)];
      }),
    ],
  },
  straightArmPulldown: {
    muscles: 'Breiter Rücken',
    draw: (t) => {
      const pose = { hip: [80, 81] as P, torso: 68, foot: [84, 138] as P, knee: -1 as const };
      const p = person({ ...pose, hand: polar(shoulderOf(pose), mix(38, -88, t), 40), elbow: 1, head: 76, muscles: ['chest'] });
      return [floor, ...tower(166, 16), ...p.legs, ...p.trunk, ...cable(p.hand, [166, 16]), ...p.arm];
    },
  },
  inclineRow: {
    muscles: 'Oberer Rücken und Oberarme',
    draw: (t) => {
      const p = person({ ...prone, hand: between([118, 115], [101, 92], t), elbow: 1, muscles: ['chest', 'upperArm'] });
      return [floor, ...incline, ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand)];
    },
  },
  yRaise: {
    muscles: 'Oberer Rücken und hintere Schultern',
    draw: (t) => {
      const p = person({ ...prone, hand: polar(shoulderOf(prone), mix(-86, 20, t), 40), elbow: 1, muscles: ['chest', 'shoulder'] });
      return [floor, ...incline, ...p.legs, ...p.trunk, ...p.arm, dot('weight', p.hand, 5), dot('gear', p.hand, 1.5)];
    },
  },
  farmersWalk: {
    muscles: 'Nacken und Unterarme',
    draw: (t) => {
      const hip: P = [98, 80 + 2 * Math.abs(2 * t - 1)];
      const swing = mix(20, -20, t);
      const other = reach(hip, [98 - swing, 138], LIMB.thigh, LIMB.shin, -1);
      const shoulder = shoulderOf({ hip, torso: 88 });
      const p = person({ hip, torso: 88, hand: [shoulder[0] + 2, shoulder[1] + 40], elbow: 1, foot: [98 + swing, 138], knee: -1, muscles: ['forearm'] });
      return [
        floor, line('body', 7, other.joint, other.end), line('body', 5, other.end, [other.end[0] + 9, other.end[1]]), line('body', 9, hip, other.joint),
        ...p.legs, ...p.trunk, line('muscle', 7, polar(shoulder, 100, 1), polar(shoulder, 92, 8)), ...p.arm,
        line('weight', 13, [p.hand[0] - 10, p.hand[1] + 2], [p.hand[0] + 10, p.hand[1] + 2]),
      ];
    },
  },
  sideNeckRaise: {
    muscles: 'Seitlicher Hals',
    draw: (t) => {
      const head = mix(-6, 28, t);
      return [...sideLying(head, 177), line('muscle', 7, polar([138, 129], head, 4), polar([138, 129], head, 9)), line('body', 6, [135, 126], [97, 125])];
    },
  },
  inclineCurl: {
    muscles: 'Vorderseite der Oberarme',
    draw: (t) => {
      const pose = { hip: [92, 108] as P, torso: 122, foot: [126, 138] as P, knee: -1 as const };
      const p = person({ ...pose, hand: handAt(shoulderOf(pose), -92, mix(-82, 52, t)), elbow: 1, head: 112, muscles: ['upperArm'] });
      return [
        floor, line('gear', 5, [82, 117], [108, 117]), line('gear', 5, [80, 112], [58, 72]), line('gear', 3, [94, 117], [94, FLOOR]),
        ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand),
      ];
    },
  },
  preacherCurl: {
    muscles: 'Vorderseite der Oberarme',
    draw: (t) => {
      const pose = { hip: [74, 106] as P, torso: 78, foot: [106, 138] as P, knee: -1 as const };
      const shoulder = shoulderOf(pose);
      const p = person({ ...pose, hand: handAt(shoulder, -42, mix(-36, 82, t)), elbow: 1, muscles: ['upperArm'] });
      return [
        floor, line('gear', 5, [60, 116], [92, 116]), line('gear', 2.5, [74, 116], [74, FLOOR]),
        line('gear', 5, [91, 81], [113, 100]), line('gear', 3, [112, 99], [112, FLOOR]), ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand),
      ];
    },
  },
  hammerCurl: { muscles: 'Oberarme außen und Unterarme', draw: curl(STAND, -76, 58, [], upright, ['upperArm', 'forearm']) },
  ropeHammerCurl: {
    muscles: 'Oberarme außen und Unterarme',
    draw: curl(STAND, -62, 58, tower(166, 134), (at, angle) => [line('gear', 1.5, at, [166, 134]), line('weight', 4, polar(at, angle + 90, 6), polar(at, angle - 90, 6))], ['upperArm', 'forearm']),
  },
  reverseCurl: { muscles: 'Oberarme außen und Unterarme', draw: curl(STAND, -76, 50, [], plate, ['upperArm', 'forearm']) },
  cableOverheadTriceps: {
    muscles: 'Rückseite der Oberarme', lowersFirst: true,
    draw: (t) => {
      const pose = { hip: [92, 82] as P, torso: 66, foot: [112, 136] as P, knee: -1 as const };
      const back = reach(pose.hip, [68, 136], LIMB.thigh, LIMB.shin, -1);
      const p = person({ ...pose, hand: handAt(shoulderOf(pose), 48, mix(54, 168, t)), elbow: 1, muscles: ['upperArm'] });
      return [
        floor, ...tower(30, 30), line('gear', 1.5, p.hand, [30, 30]), line('body', 7, back.joint, back.end), line('body', 9, pose.hip, back.joint),
        ...p.legs, ...p.trunk, ...p.arm, dot('weight', p.hand, 4),
      ];
    },
  },
  skullCrusher: {
    muscles: 'Rückseite der Oberarme', lowersFirst: true,
    draw: (t) => {
      const p = person({ hip: [118, 88], torso: 180, hand: handAt([78, 88], 104, mix(106, 206, t)), elbow: 1, foot: [146, 138], knee: -1, muscles: ['upperArm'] });
      return [
        floor, line('gear', 5, [48, 98], [126, 98]), line('gear', 2.5, [60, 98], [60, FLOOR]), line('gear', 2.5, [116, 98], [116, FLOOR]),
        ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand),
      ];
    },
  },
  cableKickback: {
    muscles: 'Gesäß',
    draw: (t) => {
      const hip: P = [95, 81];
      const stand = reach(hip, [97, 138], LIMB.thigh, LIMB.shin, -1);
      const angle = mix(-84, -140, t);
      const p = person({ hip, torso: 62, hand: [150, 62], elbow: -1, foot: polar(hip, angle, 58), knee: -1, toes: angle + 80, muscles: ['hip'] });
      return [
        floor, ...tower(150, 132), line('body', 7, stand.joint, stand.end), line('body', 5, stand.end, [stand.end[0] + 9, stand.end[1]]), line('body', 9, hip, stand.joint),
        line('gear', 1.5, p.foot, [150, 132]), ...p.legs, dot('weight', p.foot, 4.5), ...p.trunk, ...p.arm,
      ];
    },
  },
  hipAbduction: { muscles: 'Seitliches Gesäß', draw: kneeMachine(10, 32, 1, true) },
  hipAdduction: { muscles: 'Innenseite der Oberschenkel', draw: kneeMachine(34, 13, -1, false) },
  cableHipAbduction: { muscles: 'Seitliches Gesäß', draw: sideLeg(-92, -48, [28, 134], true) },
  cableHipAdduction: { muscles: 'Innenseite der Oberschenkel', draw: sideLeg(-52, -98, [172, 134], false) },
  sideLegRaise: {
    muscles: 'Seitliches Gesäß',
    draw: (t) => [
      ...sideLying(16, mix(178, 142, t)), dot('muscle', [98, 129], 7),
      line('body', 6.5, [138, 129], [156, 137]), line('body', 5.5, [156, 137], [163, 128]),
    ],
  },
  reclinedLegExtension: {
    muscles: 'Vorderseite der Oberschenkel',
    draw: (t) => {
      const knee: P = [120, 92];
      const angle = mix(-100, -6, t);
      const foot = polar(knee, angle, LIMB.shin - 0.2);
      const p = person({ hip: [90, 92], torso: 140, hand: [86, 98], elbow: 1, foot, knee: -1, head: 130, toes: angle + 80, muscles: ['thigh'] });
      return [
        floor, line('gear', 5, [82, 102], [116, 102]), line('gear', 5, [80, 98], [46, 70]), line('gear', 3, [96, 102], [96, FLOOR]),
        line('gear', 2.5, [118, 101], polar(knee, angle - 14, 27)), ...p.legs, ...p.trunk, ...p.arm, dot('weight', polar(foot, angle + 90, 7), 5),
      ];
    },
  },
  reverseNordic: {
    muscles: 'Vorderseite der Oberschenkel', lowersFirst: true,
    draw: (t) => {
      const angle = mix(90, 134, t);
      const hip = polar([118, 136], angle, LIMB.thigh);
      const shoulder = shoulderOf({ hip, torso: angle });
      const p = person({ hip, torso: angle, hand: polar(shoulder, angle - 130, 17), elbow: 1, foot: [88.2, 137], knee: -1, toes: 180, muscles: ['thigh'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  seatedLegCurl: {
    muscles: 'Rückseite der Oberschenkel',
    draw: (t) => {
      const knee: P = [110, 92];
      const angle = mix(-4, -104, t);
      const foot = polar(knee, angle, LIMB.shin - 0.2);
      const p = person({ hip: [80, 92], torso: 100, hand: [92, 88], elbow: 1, foot, knee: -1, toes: angle + 80, muscles: ['thigh'] });
      return [
        floor, line('gear', 5, [66, 102], [104, 102]), line('gear', 5, [66, 100], [58, 54]), line('gear', 3, [84, 102], [84, FLOOR]),
        ...p.legs, line('gear', 5, [97, 83], [106, 83]), ...p.trunk, ...p.arm, dot('weight', polar(foot, angle - 90, 8), 5),
      ];
    },
  },
  // Seen from the front
  copenhagenPlank: {
    muscles: 'Innenseite der Oberschenkel',
    draw: (t) => {
      const top: P = [42, 106];
      const hip: P = [101, mix(118, 114, t)];
      const shoulder: P = [140.5, 118];
      const low = between([45, 135], [44, 122], t);
      return [
        floor, line('gear', 6, [24, 113], [58, 113]), line('gear', 3, [30, 113], [30, FLOOR]), line('gear', 3, [52, 113], [52, FLOOR]),
        line('body', 7, between(hip, low, 0.5), low), line('muscle', 8, hip, between(hip, low, 0.5)),
        line('body', 7, between(hip, top, 0.5), top), line('muscle', 9, hip, between(hip, top, 0.5)),
        line('body', 6.5, shoulder, [141, 137.5]), line('body', 6, [141, 137.5], [150, 138]), line('body', 12, hip, shoulder), dot('head', polar(shoulder, 10, 17), 9),
        line('body', 6.5, shoulder, [142, 97]), line('body', 5.5, [142, 97], [142, 78]),
      ];
    },
  },
  // Seen from the front
  sumoSquat: {
    muscles: 'Innenseite der Oberschenkel', lowersFirst: true,
    draw: (t) => {
      const y = mix(88, 114, t);
      const weight: P = [100, y + 7];
      return [
        floor,
        ...SIDES.flatMap((s) => {
          const leg = reach([100 + s * 6, y], [100 + s * 34, 138], LIMB.thigh, LIMB.shin, s === 1 ? -1 : 1);
          return [line('body', 7, leg.joint, leg.end), line('body', 5, leg.end, [leg.end[0] + s * 7, leg.end[1]]), line('muscle', 9, [100 + s * 6, y], leg.joint)];
        }),
        line('body', 14, [100, y - 30], [100, y - 2]), line('body', 8, [92, y - 33], [108, y - 33]), dot('head', [100, y - 56], 9),
        ...SIDES.map((s) => line('body', 6, [100 + s * 13, y - 33], [100 + s * 4, y + 6])), ...dumbbell(weight),
      ];
    },
  },
  singleLegCalfRaise: {
    muscles: 'Obere Waden',
    draw: (t) => {
      const { foot, toes } = heel([102, 135], t);
      const hip: P = [foot[0], foot[1] - 59.5];
      const knee: P = [hip[0] + 4, hip[1] + 29.7];
      const p = person({ hip, torso: 90, hand: [131, 60], elbow: 1, foot, toes, knee: -1, muscles: ['calf'] });
      return [
        floor, step(102), line('gear', 3, [130, 50], [130, FLOOR]), line('body', 7, knee, polar(knee, 200, LIMB.shin)), line('body', 9, hip, knee),
        ...p.legs, ...p.trunk, ...p.arm,
      ];
    },
  },
  wallSitCalfRaise: {
    muscles: 'Untere Waden',
    draw: (t) => {
      const { foot, toes } = heel([114, 138], t);
      const hip: P = [76, 109];
      const p = person({ hip, torso: 90, hand: [100, 101], elbow: 1, foot, toes, knee: -1, muscles: ['calf'] });
      return [floor, line('gear', 5, [66, 30], [66, FLOOR]), ...p.legs, ...p.trunk, ...p.arm];
    },
  },
  bentKneeCalfRaise: {
    muscles: 'Untere Waden',
    draw: (t) => {
      const { foot, toes } = heel([106, 138], t);
      const pose = { hip: [foot[0] - 9, foot[1] - 52] as P, torso: 80 };
      const shoulder = shoulderOf(pose);
      const p = person({ ...pose, hand: [shoulder[0] + 2, shoulder[1] + 40.4], elbow: 1, foot, toes, knee: -1, muscles: ['calf'] });
      return [floor, ...p.legs, ...p.trunk, ...p.arm, ...dumbbell(p.hand)];
    },
  },
  wristCurl: { muscles: 'Innenseite der Unterarme', draw: wrist(DESK, -88, 0, -50, 58, desk, dumbbell) },
  reverseWristCurl: { muscles: 'Außenseite der Unterarme', draw: wrist(DESK, -88, 0, -58, 34, desk, (at) => [dot('weight', at, 5), dot('gear', at, 1.6)]) },
  cableWristCurl: {
    muscles: 'Innenseite der Unterarme',
    draw: wrist({ ...STAND, torso: 88 }, -92, -86, -96, -8, tower(166, 134), (at) => cable(at, [166, 134])),
  },
  cableReverseWristCurl: {
    muscles: 'Außenseite der Unterarme',
    draw: wrist({ ...STAND, torso: 88 }, -94, 0, -58, 40, tower(166, 134), (at) => cable(at, [166, 134])),
  },
};
