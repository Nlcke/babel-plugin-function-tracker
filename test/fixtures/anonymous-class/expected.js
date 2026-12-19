// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      try {
        _v = (0, class {});
        break _exit;
      } finally {
        const _p = _v;
        _v = void 0;
        void 0;
        _v = _p;
      }
    }
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
