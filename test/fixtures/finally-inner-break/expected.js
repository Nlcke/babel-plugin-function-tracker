// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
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
        while (true) {
          try {
            _v = 2;
            break _exit;
          } finally {
            const _p2 = _v;
            _v = void 0;
            break;
            _v = _p2;
          }
        }
        _v = _p;
      }
    }
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
