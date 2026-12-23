// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  for (let i = 0; i < 2; i++) {
    let _v,
      _err = false,
      _end;
    try {
      _end = useTracking(i);
      try {
        throw i;
      } finally {
        const _p = _v;
        _v = void 0;
        continue;
        _v = _p;
      }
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
