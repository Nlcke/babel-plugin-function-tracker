import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  const error = new Error('handled');
  expect(run(error)).toBe(3);
  expect(events).toEqual(['outer', 'inner', ['inner', error, true], ['outer', 3, false]]);
}
