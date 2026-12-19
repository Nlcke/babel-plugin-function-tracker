// @ts-ignore
import { useTracking } from 'tracker';

export function run(value, fail) {
  useTracking();
  if (fail) throw value;
  return value;
}
