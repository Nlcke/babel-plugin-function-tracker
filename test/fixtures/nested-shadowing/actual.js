// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  useTracking();
  function local(useTracking) {
    useTracking();
    return 5;
  }
  return local(() => {});
}
