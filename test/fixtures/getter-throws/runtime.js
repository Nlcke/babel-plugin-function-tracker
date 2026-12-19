import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  let reads = 0;
  const error = new Error('read');
  expect(() =>
    run({
      get value() {
        reads++;
        throw error;
      },
    }),
  ).toThrow(error);
  expect(reads).toBe(1);
  expect(events[1][1]).toBe(error);
  expect(events[1][2]).toBe(true);
}
