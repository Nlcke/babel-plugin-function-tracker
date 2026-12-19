import { expect } from '@jest/globals';

export default async function verify({ run, events }) {
  const error = new Error('late');
  await expect(run(Promise.reject(error))).rejects.toBe(error);
  expect(events).toEqual(['a', 'b', ['b', error, true], ['a', error, true]]);
}
