import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBe(1);
  expect(events).toEqual(['task', ['task', 1, false]]);
}
