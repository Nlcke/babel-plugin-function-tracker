import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBe(5);
  expect(events).toEqual(['task', ['task', 5, false]]);
}
