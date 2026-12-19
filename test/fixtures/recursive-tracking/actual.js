// @ts-ignore
import { useTracking } from 'tracker';

export function run(n) {
  useTracking(n);
  return n === 0 ? 1 : n * run(n - 1);
}
