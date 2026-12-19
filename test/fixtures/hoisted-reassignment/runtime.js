import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBe(9);
  expect(events).toEqual(['task', ['task', 9, false]]);
}
