import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const resolved = Promise.resolve(3);
  await expect(run(resolved)).resolves.toBe(6);
  const rejected = Promise.reject(4);
  await expect(run(rejected)).rejects.toBe(8);
  expect(events).toStrictEqual([
    'a',
    'b',
    ['b', resolved, null],
    ['b', 3, false],
    ['a', 6, false],
    'a',
    'b',
    ['b', rejected, null],
    ['b', 4, true],
    ['a', 8, true],
  ]);
}
