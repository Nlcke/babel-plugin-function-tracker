import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  for (const value of [false, null, 0, '', undefined, NaN, new Error('returned')]) {
    expect(run(value, false)).toBe(value);
    const caught = [];
    try {
      run(value, true);
    } catch (e) {
      caught.push(e);
    }
    expect(caught).toStrictEqual([value]);
    expect(events.splice(0)).toStrictEqual([
      'task',
      ['task', value, false],
      'task',
      ['task', value, true],
    ]);
  }
}
