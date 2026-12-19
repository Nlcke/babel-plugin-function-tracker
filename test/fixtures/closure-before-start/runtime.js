import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  const obj = {};
  expect(run(obj)).toBe(obj);
  expect(events[1][1]).toBe(obj);
}
