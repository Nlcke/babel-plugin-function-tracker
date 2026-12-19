import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  const value = {};
  expect(run(() => value)).toBe(value);
  expect(events.splice(0)).toEqual([
    'outer',
    'inner',
    ['inner', value, false],
    ['outer', value, false],
  ]);
  const error = new Error('read');
  expect(() =>
    run(() => {
      throw error;
    }),
  ).toThrow(error);
  expect(events).toEqual(['outer', 'inner', ['inner', error, true], ['outer', error, true]]);
}
