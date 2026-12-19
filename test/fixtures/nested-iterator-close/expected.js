// @ts-ignore
import { useTracking } from 'tracker';
export function run(items) {
  const _end2 = useTracking('outer');
  let _v;
  try {
    _exit: {
      for (const item of items) {
        const _end = useTracking('inner');
        try {
          _v = _end(item, false);
          break _exit;
        } catch (_e) {
          throw _end(_e, true);
        }
      }
    }
  } catch (_e2) {
    throw _end2(_e2, true);
  }
  return _end2(_v, false);
}
