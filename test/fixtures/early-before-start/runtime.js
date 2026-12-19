import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run(0)).toBe(0);
  expect(() => run(1)).toThrow('early');
  expect(events).toEqual([]);
  expect(run(2)).toBe(2);
  expect(events).toEqual(['task', ['task', 2, false]]);
}
