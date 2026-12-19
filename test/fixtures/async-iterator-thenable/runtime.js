import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const input = {
    [Symbol.asyncIterator]() {
      return this;
    },
    async next() {
      return {
        done: false,
        value: {
          then(resolve) {
            events.push('settle');
            resolve(5);
          },
        },
      };
    },
    async return() {
      events.push('close');
      return { done: true };
    },
  };
  expect(await run(input)).toBe(5);
  expect(events).toEqual(['task', 'close', 'settle', ['task', 5, false]]);
}
