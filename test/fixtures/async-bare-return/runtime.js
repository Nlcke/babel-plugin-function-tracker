import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const first = run(true);
  const second = run(false);
  expect(events).toStrictEqual([
    'task',
    ['task', undefined, false],
    'task',
    ['task', undefined, false],
  ]);
  await Promise.all([first, second]);
}
