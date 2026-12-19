import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  const p = Promise.resolve(2);
  expect(run(p)).toBe(p);
  expect(events[1][1]).toBe(p);
  expect(events[1][2]).toBe(false);
}
