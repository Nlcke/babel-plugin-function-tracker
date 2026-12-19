// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  const _end2 = useTracking('outer');
  let _v;
  try {
    _exit: {
      try {
        _v = 42;
        break _exit;
      } finally {
        const _p = _v;
        _v = void 0;
        const _end = useTracking('inner');
        _end(void 0, false);
        _v = _p;
      }
    }
  } catch (_e) {
    throw _end2(_e, true);
  }
  return _end2(_v, false);
}
