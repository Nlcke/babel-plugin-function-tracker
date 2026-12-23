// @ts-ignore
import { useTracking } from 'tracker';
export function run(mode) {
  let _v,
    _returning,
    _err = false,
    _end;
  try {
    if (mode === 0) return ((_returning = true), (_v = 0));
    if (mode === 1) throw new Error('early');
    _end = useTracking();
    return ((_returning = true), (_v = mode));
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
