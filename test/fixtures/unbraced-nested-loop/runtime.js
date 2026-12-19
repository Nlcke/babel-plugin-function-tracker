import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(
    run([
      [1, 2],
      [3, 4],
    ]),
  ).toBe(1);
  expect(events).toEqual(['task', ['task', 1, false]]);
}
