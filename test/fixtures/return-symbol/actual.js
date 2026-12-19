// @ts-ignore
import { useTracking } from 'tracker';

export function run(value) {
  useTracking();
  return value;
}
