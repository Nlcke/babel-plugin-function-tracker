// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  useTracking();
  return get();
  function get() {
    return 1;
  }
  function get() {
    return 2;
  }
}
