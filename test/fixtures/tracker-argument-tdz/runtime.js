import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(() => run()).toThrow(ReferenceError);
  expect(events).toEqual([]);
}
