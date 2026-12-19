// @ts-ignore
import { useTracking } from 'tracker';
export function run(value) {
  const _end = useTracking();
  try {
    return _end(value, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
