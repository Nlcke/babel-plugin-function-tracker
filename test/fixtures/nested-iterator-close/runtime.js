import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  function* items() {
    try {
      yield 7;
    } finally {
      events.push('close');
    }
  }
  expect(run(items())).toBe(7);
  expect(events).toEqual(['outer', 'inner', ['inner', 7, false], 'close', ['outer', 7, false]]);
}
