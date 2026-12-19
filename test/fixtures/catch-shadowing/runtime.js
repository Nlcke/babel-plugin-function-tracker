import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run(() => events.push('local'))).toBe(2);
  expect(events).toEqual(['task', 'local', ['task', 2, false]]);
}
