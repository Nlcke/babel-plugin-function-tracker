import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const error = new Error('iterator close');
  async function* items() {
    try {
      yield 7;
    } finally {
      events.push('close');
      throw error;
    }
  }
  await expect(run(items())).rejects.toBe(error);
  expect(events).toEqual(['task', 'close', ['task', error, true]]);
  expect(events[2][1]).toBe(error);
}
