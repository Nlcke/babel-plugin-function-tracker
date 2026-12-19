import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run(false)).toBe(1);
  expect(run(true)).toBe(2);
  expect(events).toEqual(['task', ['task', 1, false], 'task', ['task', 2, false]]);
}
