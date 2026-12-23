import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBe(7);
  expect(run('override')).toBe(11);
  let thrown;
  try {
    run('throw');
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBe(2);
  expect(events).toStrictEqual([
    'outer',
    'inner',
    ['inner', 3, false],
    ['outer', 6, false],
    'outer',
    'inner',
    ['inner', 5, false],
    ['outer', 10, false],
    'outer',
    ['outer', 1, true],
  ]);
}
