import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  await expect(run(Promise.reject(new Error('request')))).resolves.toBe(0);
  expect(events).toEqual(['task', ['task', 0, false]]);
}
