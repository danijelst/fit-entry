import { arrange, bounds, gutter, panel } from '../src/domain/layout';

const none = { left: 0, right: 0 };
const at = (width: number, height: number, bar: 'left' | 'right' | null = null, tabs = true) =>
  arrange({ width, height, insets: bar ? { ...none, [bar]: 84 } : none, bar, tabs });

test('a phone keeps one column and the tabs at the bottom', () => {
  expect(at(393, 852)).toMatchObject({ rail: null, columns: null, content: 393, short: false });
  expect(panel(at(393, 852))).toEqual(none);
});

test('an iPad has two columns, in landscape with the tabs at the side', () => {
  expect(at(820, 1180)).toMatchObject({ rail: null, columns: [410, 410] });
  expect(at(1180, 820)).toMatchObject({ rail: { edge: 'left' }, columns: [506, 590] });
  expect(at(1180, 820, null, false).rail).toBeNull();
});

test('a narrow window on an iPad looks like a phone', () => {
  expect(at(375, 1000)).toMatchObject({ rail: null, columns: null });
});

test('an open iPhone Duo splits at the hinge and keeps sheets on one side of it', () => {
  const open = at(951, 669, 'right');
  expect(open.columns).toEqual([475.5, 391.5]);
  expect(panel(open)).toEqual({ left: 475.5, right: 84 });
  // Without tabs the camera and the status bar still need their place.
  expect(bounds(at(951, 669, 'right', false))).toEqual({ left: 0, right: 84 });
});

test('a closed iPhone Duo has two equal columns beside its bar', () => {
  expect(at(678, 466, 'right')).toMatchObject({ short: true, columns: [297, 297], content: 594 });
  expect(panel(at(678, 466, 'right'))).toEqual({ left: 0, right: 84 });
});

test('the left app in Split View has its bar on the left', () => {
  const half = at(469, 669, 'left');
  expect(half).toMatchObject({ rail: { edge: 'left', width: 84 }, columns: null, content: 385 });
  expect(panel(half)).toEqual({ left: 84, right: 0 });
});

test('a single column never gets wider than readable', () => {
  expect(gutter(393)).toBe(20);
  expect(gutter(1000)).toBe(140);
});
