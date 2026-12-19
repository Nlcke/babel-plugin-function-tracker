import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  function* items() {
    try {
      yield 2;
    } finally {
      events.push('close');
      throw new Error('close');
    }
  }
  expect(run(items())).toBeUndefined();
  expect(events).toStrictEqual(['task', 'close', ['task', undefined, false]]);
}
