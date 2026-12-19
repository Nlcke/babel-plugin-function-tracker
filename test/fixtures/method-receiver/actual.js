// @ts-ignore
import { useTracking } from 'tracker';

export function run(a) {
  useTracking();
  return this.base + arguments[0] + a;
}
