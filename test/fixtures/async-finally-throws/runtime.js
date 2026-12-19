import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const error = new Error('release');
  await expect(run(Promise.reject(error))).rejects.toBe(error);
  expect(events).toEqual(['task', ['task', error, true]]);
}
