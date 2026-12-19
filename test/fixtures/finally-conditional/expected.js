// @ts-ignore
import { useTracking } from 'tracker';
export function run(override) {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      try {
        _v = 1;
        break _exit;
      } finally {
        const _p = _v;
        _v = void 0;
        if (override) {
          _v = 2;
          break _exit;
        }
        _v = _p;
      }
    }
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
