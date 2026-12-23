// @ts-ignore
import { useTracking } from 'tracker';
export function run(_end, _e) {
  let _v2,
    _returning,
    _err2 = false,
    _end2;
  try {
    const _v = 2,
      _err = 3,
      _p = 4;
    _end2 = useTracking('test');
    try {
      return ((_returning = true), (_v2 = _end + _e + _v + _err + _p));
    } finally {
      const _p3 = _returning;
      _returning = void 0;
      const _p2 = _v2;
      _v2 = void 0;
      void _p;
      _v2 = _p2;
      _returning = _p3;
    }
  } catch (_e2) {
    _err2 = true;
    _v2 = _e2;
    throw _e2;
  } finally {
    if (_end2) _v2 = _end2(_v2, _err2);
    if (_err2) throw _v2;
    if (_returning && _end2) return _v2;
  }
}
