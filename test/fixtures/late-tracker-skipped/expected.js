// @ts-ignore
import { useTracking } from 'tracker';
export function run(skip) {
  let _v,
    _returning,
    _err = false,
    _end2;
  const _end = useTracking('outer');
  try {
    if (skip) return ((_returning = true), (_v = 1));
    _end2 = useTracking('inner');
    return ((_returning = true), (_v = 2));
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end2) _v = _end2(_v, _err);
    _v = _end(_v, _err);
    if (_err) throw _v;
    if (_returning) return _v;
  }
}
