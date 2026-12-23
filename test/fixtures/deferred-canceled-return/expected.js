import { useTracking } from 'tracker';
export function run() {
  outer: for (let i = 0; i < 3; i++) {
    let _v,
      _returning,
      _err = false,
      _end;
    try {
      _end = useTracking(i);
      try {
        return ((_returning = true), (_v = 1));
      } finally {
        const _p2 = _returning;
        _returning = void 0;
        const _p = _v;
        _v = void 0;
        if (i === 0) continue outer;
        break outer;
        _v = _p;
        _returning = _p2;
      }
    } catch (_e) {
      _err = true;
      _v = _e;
      throw _e;
    } finally {
      if (_end) _v = _end(_v, _err);
      if (_err) throw _v;
      if (_returning && _end) return _v;
    }
  }
  return 2;
}
