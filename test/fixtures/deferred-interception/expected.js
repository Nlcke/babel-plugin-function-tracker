import { useTracking } from 'tracker';
export function run(mode) {
  let _v,
    _returning,
    _err = false,
    _end2,
    _end;
  try {
    _end = useTracking('outer', (value) => value + 1);
    if (mode === 'throw') throw 1;
    _end2 = useTracking('inner', (value) => value * 2);
    try {
      return ((_returning = true), (_v = 3));
    } finally {
      const _p2 = _returning;
      _returning = void 0;
      const _p = _v;
      _v = void 0;
      if (mode === 'override') return ((_returning = true), (_v = 5));
      _v = _p;
      _returning = _p2;
    }
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end2) _v = _end2(_v, _err);
    if (_end) _v = _end(_v, _err);
    if (_err) throw _v;
    if (_returning && _end) return _v;
  }
}
