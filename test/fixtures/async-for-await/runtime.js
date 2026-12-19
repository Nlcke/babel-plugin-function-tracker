import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  async function* items() {
    try {
      yield 4;
    } finally {
      events.push('close');
    }
  }
  expect(await run(items())).toBe(4);
  expect(events).toEqual(['task', 'close', ['task', 4, false]]);
  events.length = 0;
  expect(await run([])).toBeUndefined();
  expect(events).toStrictEqual(['task', ['task', undefined, false]]);
}
