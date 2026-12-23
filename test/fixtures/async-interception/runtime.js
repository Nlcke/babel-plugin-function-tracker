import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  await expect(run(Promise.resolve(3))).resolves.toBe(7);
  await expect(run(Promise.reject(4))).rejects.toBe(9);
  expect(events).toStrictEqual([
    'outer',
    'inner',
    ['inner', 3, false],
    ['outer', 6, false],
    'outer',
    'inner',
    ['inner', 4, true],
    ['outer', 8, true],
  ]);
}
