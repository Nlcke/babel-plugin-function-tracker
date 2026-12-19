import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  for (const value of [0, -0, 3, NaN, true, false, '', 'text', undefined, null, 2n, Symbol('id')]) {
    const result = run(() => value);
    expect(events.splice(0)).toStrictEqual(['task', ['task', value, false]]);
    expect(await result).toBe(value);
  }
}
