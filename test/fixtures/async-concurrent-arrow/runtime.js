import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  let resume;
  const pending = run(
    'first',
    new Promise((resolve) => {
      resume = resolve;
    }),
  );
  expect(await run('second')).toBe('second');
  resume();
  expect(await pending).toBe('first');
  expect(events).toEqual([
    'first',
    'second',
    ['second', 'second', false],
    ['first', 'first', false],
  ]);
}
