// @ts-ignore
import { useTracking } from 'tracker';
export function run(obj) {
  const _end = useTracking();
  try {
    return _end(obj.value, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
