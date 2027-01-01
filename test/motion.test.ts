import { CATALOG } from '../src/domain/catalog';
import { BOX } from '../src/domain/drawing';
import { CYCLE, MOTIONS, phase } from '../src/domain/motion';

test('every exercise of the catalogue has a movement', () => {
  expect(Object.keys(MOTIONS).sort()).toEqual(Object.keys(CATALOG).sort());
});

test.each(Object.entries(MOTIONS))('%s moves smoothly and stays in the picture', (_, motion) => {
  const corners = (t: number) =>
    motion.draw(t).flatMap((s) => ('points' in s ? s.points.map(([x, y]) => [x, y, s.width / 2]) : [[...s.at, s.r]]));
  let before = corners(0);
  for (let i = 0; i <= 50; i++) {
    const now = corners(i / 50);
    expect(now).toHaveLength(before.length);
    now.forEach(([x, y, r], k) => {
      expect(x - r).toBeGreaterThanOrEqual(0);
      expect(x + r).toBeLessThanOrEqual(BOX.width);
      expect(y - r).toBeGreaterThanOrEqual(0);
      expect(y + r).toBeLessThanOrEqual(BOX.height);
      expect(Math.hypot(x - before[k][0], y - before[k][1])).toBeLessThan(6);
    });
    before = now;
  }
});

test('a repetition starts and ends in the start position and reaches the turning point', () => {
  for (const lowersFirst of [true, false]) {
    expect(phase(0, lowersFirst)).toBeCloseTo(0);
    expect(phase(CYCLE - 1, lowersFirst)).toBeCloseTo(0);
    expect(Math.max(...Array.from({ length: 100 }, (_, i) => phase((i * CYCLE) / 100, lowersFirst)))).toBeCloseTo(1);
  }
});
