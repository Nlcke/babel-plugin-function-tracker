import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const pending = run(Promise.resolve(2), () => events.push('release'));
  expect(events).toEqual(['task', 'release']);
  expect(await pending).toBe(2);
  expect(events[2]).toEqual(['task', 2, false]);
}
