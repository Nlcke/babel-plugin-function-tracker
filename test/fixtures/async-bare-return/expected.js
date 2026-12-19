// @ts-ignore
import { useTracking } from 'tracker';
export async function run(skip) {
  const _end = useTracking();
  try {
    if (skip) return _end(void 0, false);
    _end(void 0, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
