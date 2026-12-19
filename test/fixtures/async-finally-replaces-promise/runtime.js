import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  let reads = 0;
  const discarded = {
    get then() {
      reads++;
    },
  };
  expect(await run(discarded)).toBe(42);
  expect(reads).toBe(0);
  expect(events).toEqual(['task', ['task', 42, false]]);
}
