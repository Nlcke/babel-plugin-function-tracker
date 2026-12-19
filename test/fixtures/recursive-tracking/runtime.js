import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run(3)).toBe(6);
  expect(events).toEqual([3, 2, 1, 0, [0, 1, false], [1, 1, false], [2, 2, false], [3, 6, false]]);
}
