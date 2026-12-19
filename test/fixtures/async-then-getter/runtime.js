import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const error = new Error('then');
  let count = 0;
  await expect(
    run({
      get then() {
        count++;
        throw error;
      },
    }),
  ).rejects.toBe(error);
  expect(count).toBe(1);
  expect(events).toEqual(['read', ['read', error, true]]);
}
