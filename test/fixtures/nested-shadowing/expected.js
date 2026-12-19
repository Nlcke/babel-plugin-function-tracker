// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  const _end = useTracking();
  try {
    function local(useTracking) {
      useTracking();
      return 5;
    }
    return _end(
      local(() => {}),
      false,
    );
  } catch (_e) {
    throw _end(_e, true);
  }
}
