import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run(1, 5)).toBe(15);
  expect(events).toEqual(['test', ['test', 15, false]]);
}
