import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  let calls = 0;
  const result = await run({
    then(done) {
      calls++;
      done(3);
    },
  });
  expect(result).toBe(3);
  expect(calls).toBe(1);
  expect(events).toEqual(['outer', 'inner', ['inner', 3, false], ['outer', 3, false]]);
}
