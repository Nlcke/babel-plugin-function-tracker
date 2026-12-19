import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run('inner')).toBe(2);
  expect(events).toEqual(['outer', 'inner', ['inner', 2, false], ['outer', 2, false]]);
}
