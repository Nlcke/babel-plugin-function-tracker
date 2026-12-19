import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run(0)).toBe(4);
  expect(run(1)).toBe(2);
  expect(run(2)).toBe(3);
  expect(events).toStrictEqual([
    'break',
    ['break', undefined, false],
    'return',
    ['return', 2, false],
  ]);
}
