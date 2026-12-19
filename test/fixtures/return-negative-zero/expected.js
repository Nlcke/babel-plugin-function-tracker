// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  const _end = useTracking();
  try {
    return _end(-0, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
