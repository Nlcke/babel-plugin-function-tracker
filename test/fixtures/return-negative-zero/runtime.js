import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBe(-0);
  expect(events[1][1]).toBe(-0);
  expect(events[1][2]).toBe(false);
}
