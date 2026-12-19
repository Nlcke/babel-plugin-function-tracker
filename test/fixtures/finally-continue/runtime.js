import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBeUndefined();
  expect(events).toStrictEqual([0, [0, undefined, false], 1, [1, undefined, false]]);
}
