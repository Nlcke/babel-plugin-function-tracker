import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run.call({ base: 10 }, 3)).toBe(16);
  expect(events).toEqual(['task', ['task', 16, false]]);
}
