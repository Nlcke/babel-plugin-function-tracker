// @ts-ignore
import { useTracking } from 'tracker';
export function run(mode) {
  switch (mode) {
    case 0: {
      let _v,
        _err = false;
      const _end = useTracking('break');
      try {
        break;
      } catch (_e) {
        _err = true;
        _v = _e;
        throw _e;
      } finally {
        _v = _end(_v, _err);
        if (_err) throw _v;
      }
    }
    case 1: {
      const _end2 = useTracking('return');
      try {
        return _end2(2, false);
      } catch (_e2) {
        throw _end2(_e2, true);
      }
    }
    default:
      return 3;
  }
  return 4;
}
