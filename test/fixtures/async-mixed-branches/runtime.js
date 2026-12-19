import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const first = run('literal');
  expect(events).toEqual(['task', ['task', 42, false]]);
  expect(await first).toBe(42);
  const empty = run('empty');
  expect(events[3]).toStrictEqual(['task', undefined, false]);
  await empty;
  const last = run('promise', Promise.resolve(undefined));
  expect(events).toHaveLength(5);
  expect(await last).toBeUndefined();
  expect(events[5]).toStrictEqual(['task', undefined, false]);
}
