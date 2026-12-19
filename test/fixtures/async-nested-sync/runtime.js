import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const p = Promise.resolve(1);
  expect(await run(p)).toBe(1);
  expect(events[2][1]).toBe(p);
  expect(events).toEqual(['outer', 'sync', ['sync', p, false], ['outer', 1, false]]);
}
