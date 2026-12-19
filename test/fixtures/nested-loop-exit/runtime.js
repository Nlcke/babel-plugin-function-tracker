import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  function* items() {
    try {
      yield 0;
      yield 3;
    } finally {
      events.push('inner');
    }
  }
  function* groups() {
    try {
      yield items();
    } finally {
      events.push('outer');
    }
  }
  expect(run(groups())).toBe(3);
  expect(events).toEqual(['task', 'inner', 'outer', ['task', 3, false]]);
}
