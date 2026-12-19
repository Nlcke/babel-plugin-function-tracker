// @ts-ignore
import { useTracking } from 'tracker';

export function run(obj) {
  useTracking();
  return obj.value;
}
