import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  await expect(run(undefined)).rejects.toBeUndefined();
  expect(events).toStrictEqual(['task', ['task', undefined, true]]);
}
