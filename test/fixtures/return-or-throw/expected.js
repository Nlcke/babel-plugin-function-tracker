// @ts-ignore
import { useTracking } from 'tracker';
export function run(value, fail) {
  const _end = useTracking();
  try {
    if (fail) throw value;
    return _end(value, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
