import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  const error = new Error('override');
  expect(() => run(error)).toThrow(error);
  expect(events[1][1]).toBe(error);
  expect(events[1][2]).toBe(true);
}
