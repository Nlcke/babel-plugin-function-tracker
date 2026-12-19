// @ts-ignore
import { useTracking } from 'tracker';
export function run(p) {
  const _end = useTracking();
  try {
    return _end(p, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
