import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBe(2);
  expect(events).toEqual(['task', ['task', 2, false]]);
}
