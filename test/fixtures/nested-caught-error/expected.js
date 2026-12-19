// @ts-ignore
import { useTracking } from 'tracker';
export function run(error) {
  const _end2 = useTracking('outer');
  try {
    try {
      const _end = useTracking('inner');
      try {
        throw error;
      } catch (_e) {
        throw _end(_e, true);
      }
    } catch {
      return _end2(3, false);
    }
    _end2(void 0, false);
  } catch (_e2) {
    throw _end2(_e2, true);
  }
}
