// @ts-ignore
import { useTracking } from 'tracker';
export function run(value) {
  let _v,
    _returning,
    _err = false,
    _end;
  try {
    const read = () => later;
    _end = useTracking();
    const later = value;
    return ((_returning = true), (_v = read()));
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
