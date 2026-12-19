import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  expect(run()).toBeUndefined();
  expect(events).toStrictEqual(['task', ['task', undefined, false]]);
}
