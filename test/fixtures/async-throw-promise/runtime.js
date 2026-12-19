import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const p = Promise.resolve(2);
  await expect(run(p)).rejects.toBe(p);
  expect(events[1][1]).toBe(p);
  expect(events[1][2]).toBe(true);
}
