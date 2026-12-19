import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run([-1, 3])).toBe(3);
  expect(run([0, 5])).toBe(0);
  expect(events).toStrictEqual(['task', ['task', 3, false], 'task', ['task', 0, false]]);
}
