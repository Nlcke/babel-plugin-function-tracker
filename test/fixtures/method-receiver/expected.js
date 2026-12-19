// @ts-ignore
import { useTracking } from 'tracker';
export function run(a) {
  const _end = useTracking();
  try {
    return _end(this.base + arguments[0] + a, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
