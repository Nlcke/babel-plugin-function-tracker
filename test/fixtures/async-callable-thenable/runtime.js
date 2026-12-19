import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const thenable = () => {};
  let reads = 0;
  Object.defineProperty(thenable, 'then', {
    get() {
      reads++;
      return (resolve) => resolve(42);
    },
  });
  expect(await run(thenable)).toBe(42);
  expect(reads).toBe(1);
  expect(events).toEqual(['outer', 'inner', ['inner', 42, false], ['outer', 42, false]]);
}
