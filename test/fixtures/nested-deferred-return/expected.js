// @ts-ignore
import { useTracking } from 'tracker';
export function run(name) {
  const _end2 = useTracking('outer');
  let _v2;
  try {
    _exit: {
      if (name) {
        let _v,
          _err = false,
          _end;
        try {
          _end = useTracking(name);
          try {
            _v2 = _v = 1;
            break _exit;
          } finally {
            _v2 = _v = 2;
            break _exit;
          }
        } catch (_e) {
          _err = true;
          _v = _e;
          throw _e;
        } finally {
          if (_end) _end(_v, _err);
        }
      }
      _v2 = 0;
    }
  } catch (_e2) {
    throw _end2(_e2, true);
  }
  return _end2(_v2, false);
}
