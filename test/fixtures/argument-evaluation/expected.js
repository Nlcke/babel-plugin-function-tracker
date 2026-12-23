// @ts-ignore
import { useTracking } from 'tracker';
export function run(next) {
  let _v,
    _returning,
    _err = false,
    _end;
  try {
    _end = useTracking(next());
    return ((_returning = true), (_v = next()));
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
