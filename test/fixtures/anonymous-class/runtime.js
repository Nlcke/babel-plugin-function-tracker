import { expect } from '@jest/globals';

export default function verify({ run, events }) {
  const result = run();
  expect(result.name).toBe('');
  expect(events[1][1]).toBe(result);
}
