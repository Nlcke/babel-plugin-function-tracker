import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  let tracker;
  expect(
    typeof run((fn) => {
      tracker = fn;
    }),
  ).toBe('function');
  expect(typeof tracker).toBe('function');
  expect(events).toEqual(['assigned', 'optional', 'test']);
}
