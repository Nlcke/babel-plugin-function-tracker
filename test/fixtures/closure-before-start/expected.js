// @ts-ignore
import { useTracking } from 'tracker';
export function run(value) {
  let _v,
    _err = false,
    _end;
  try {
    const read = () => later;
    _end = useTracking();
    const later = value;
    return (_v = read());
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end) _end(_v, _err);
  }
}
