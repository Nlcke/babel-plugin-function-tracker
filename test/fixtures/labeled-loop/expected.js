// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  outer: for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      let _v,
        _err = false,
        _end;
      try {
        _end = useTracking(i);
        if (i === 0) continue outer;
        break outer;
      } catch (_e) {
        _err = true;
        _v = _e;
        throw _e;
      } finally {
        if (_end) _v = _end(_v, _err);
        if (_err) throw _v;
      }
    }
  }
  return 4;
}
