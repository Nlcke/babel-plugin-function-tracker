import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const error = new Error('before');
  await expect(run(Promise.reject(error))).rejects.toBe(error);
  expect(events).toEqual([]);
  expect(await run()).toBe(5);
  expect(events).toEqual(['task', ['task', 5, false]]);
}
