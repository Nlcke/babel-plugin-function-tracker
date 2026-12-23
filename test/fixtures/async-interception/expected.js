import { useTracking } from 'tracker';
export async function run(p) {
  let _v,
    _err = false,
    _end2,
    _end;
  try {
    _end = useTracking('outer', (value) => value + 1);
    _end2 = useTracking('inner', (value) => value * 2);
    _v = p;
    if (_end && _v !== null && (typeof _v === 'object' || typeof _v === 'function')) _v = await _v;
    return _v;
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end2) _v = _end2(_v, _err);
    if (_end) _v = _end(_v, _err);
    if (_err) throw _v;
    return _v;
  }
}
