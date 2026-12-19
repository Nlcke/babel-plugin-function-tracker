// @ts-ignore
import { useTracking } from 'tracker';
export function run(read) {
  const _end2 = useTracking('outer');
  try {
    if (read) {
      const _end = useTracking('inner');
      try {
        return _end2(_end(read(), false), false);
      } catch (_e) {
        throw _end(_e, true);
      }
    }
    return _end2(0, false);
  } catch (_e2) {
    throw _end2(_e2, true);
  }
}
