import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const value = { id: 1 };
  const pending = run(Promise.resolve(value));
  expect(events).toEqual(['task']);
  expect(await pending).toBe(value);
  expect(events[1][1]).toBe(value);
  expect(events[1][2]).toBe(false);
}
