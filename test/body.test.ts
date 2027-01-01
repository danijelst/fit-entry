import { type Body, type Side, TARGETS, VIEW, BODIES, CLOSE_UPS } from '../src/domain/body';
import { BODY_PARTS, PART_GROUPS } from '../src/domain/catalog';

/** Middle of the first shape of a zone */
const middleOf = (path: string) => {
  const n = path.split('Z')[0].match(/-?[\d.]+/g)!.map(Number);
  const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  return [mid(n.filter((_, i) => i % 2 === 0)), mid(n.filter((_, i) => i % 2))];
};

test('every body part has a zone', () => {
  const zones = new Set([...BODIES.male.zones.front, ...BODIES.male.zones.back].map((z) => z.part));
  expect([...zones].sort()).toEqual(BODY_PARTS.map((b) => b.key).sort());
});

test.each([['male', 'front'], ['male', 'back'], ['female', 'front'], ['female', 'back']] as [Body, Side][])('tap areas on the %s %s cover their drawing, do not overlap and stay in the picture', (body, side) => {
  for (const { part, path } of BODIES[body].zones[side]) {
    const [x1, y1, x2, y2] = TARGETS[side].find((t) => t.parts.includes(part))!.hit;
    expect(x2).toBeLessThanOrEqual(VIEW.width / 2);
    const middle = middleOf(path);
    expect(middle[0]).toBeGreaterThan(x1);
    expect(middle[0]).toBeLessThan(x2);
    expect(middle[1]).toBeGreaterThan(y1);
    expect(middle[1]).toBeLessThan(y2);
    // At least about 34 points at the size used for choosing.
    expect(Math.min(x1 ? x2 - x1 : 2 * x2, y2 - y1)).toBeGreaterThanOrEqual(31);
  }
  const zones = TARGETS[side].map((z) => z.hit);
  zones.forEach((a, i) => zones.slice(i + 1).forEach((b) => expect(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]).toBe(false)));
});

test('every group has a close-up', () => {
  expect(CLOSE_UPS.male.map((c) => c.parts)).toEqual(PART_GROUPS.map((g) => g.parts));
});

test.each(['male', 'female'] as Body[])('every part of a close-up can be tapped on the %s body', (body) => {
  for (const { parts, targets, side: view, center, size } of CLOSE_UPS[body]) {
    expect([...new Set(targets.flatMap((t) => t.parts))].sort()).toEqual([...parts].sort());
    // Of two bodies side by side, on a screen of 360 by 310 points
    const width = view === 'both' ? 2 * (86 - size[0]) : size[0];
    const scale = Math.min(310 / size[1], 320 / width);
    for (const { side, parts: [part], hit: [x1, y1, x2, y2] } of targets) {
      const [x, y] = middleOf(BODIES[body].zones[side].find((z) => z.part === part)!.path);
      expect(`${part} ${x > x1 && x < x2 && y > y1 && y < y2}`).toBe(`${part} true`);
      if (view === 'both') expect(x1).toBeGreaterThanOrEqual(size[0] - 10);
      else expect(Math.abs(x2 - center[0])).toBeLessThanOrEqual(size[0] / 2);
      expect((y2 - y1) * scale).toBeGreaterThanOrEqual(44);
      expect((x1 ? x2 - x1 : 2 * x2) * scale).toBeGreaterThanOrEqual(44);
    }
    targets.forEach(({ side, hit: a }, i) => targets.slice(i + 1).filter((t) => t.side === side)
      .forEach(({ hit: b }) => expect(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]).toBe(false)));
  }
});
