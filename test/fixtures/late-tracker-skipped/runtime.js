import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run(true)).toBe(1);
  expect(run(false)).toBe(2);
  expect(events).toEqual([
    'outer',
    ['outer', 1, false],
    'outer',
    'inner',
    ['inner', 2, false],
    ['outer', 2, false],
  ]);
}
