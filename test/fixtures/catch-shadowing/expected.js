// @ts-ignore
import { useTracking } from 'tracker';
export function run(input) {
  const _end = useTracking();
  try {
    try {
      throw input;
    } catch (useTracking) {
      useTracking();
      return _end(2, false);
    }
    _end(void 0, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
