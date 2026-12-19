import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBe(42);
  expect(events).toStrictEqual([
    'outer',
    'inner',
    ['inner', undefined, false],
    ['outer', 42, false],
  ]);
}
