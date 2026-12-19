import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBe(42);
  expect(events).toEqual(['task', ['task', 42, false]]);
}
