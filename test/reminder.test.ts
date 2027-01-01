import { FIRST_DAYS } from '../src/domain/days';
import { describeReminder, followDays, readReminder, toggleDay } from '../src/domain/reminder';

test('starts switched off and ignores broken settings', () => {
  for (const bad of [null, '', '{}', '{"on":true,"days":[8],"hour":18,"minute":0}', '{"on":true,"days":[1],"hour":24,"minute":0}'])
    expect(readReminder(bad).on).toBe(false);
  expect(readReminder('{"on":true,"days":[],"hour":7,"minute":5}').on).toBe(false);
});

test('days and time', () => {
  const r = readReminder('{"on":true,"days":[1,5],"hour":7,"minute":5}');
  expect(describeReminder(r)).toBe('Mo., Fr. um 7:05 Uhr');
  expect(toggleDay(r, 3).days).toEqual([1, 3, 5]);
  expect(toggleDay(r, 1).days).toEqual([5]);
  expect(describeReminder({ ...r, days: [1, 2, 3, 4, 5, 6, 7] })).toBe('Jeden Tag um 7:05 Uhr');
});

test('weekdays of the units come first, each only once', () => {
  const r = readReminder('{"on":true,"days":[1,5],"hour":7,"minute":5}');
  expect(followDays(r, FIRST_DAYS)).toBe(r);
  expect(followDays(r, [{ ...FIRST_DAYS[0], weekdays: [2, 6] }, { ...FIRST_DAYS[1], weekdays: [1, 2] }]).days).toEqual([1, 2, 6]);
});
