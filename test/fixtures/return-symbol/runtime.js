import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  const value = Symbol('id');
  expect(run(value)).toBe(value);
  expect(events).toEqual(['task', ['task', value, false]]);
}
