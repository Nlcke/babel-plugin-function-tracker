import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  let count = 0;
  expect(run(() => ++count)).toBe(2);
  expect(count).toBe(2);
  expect(events).toEqual([1, [1, 2, false]]);
}
