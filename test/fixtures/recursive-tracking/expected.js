// @ts-ignore
import { useTracking } from 'tracker';
export function run(n) {
  let _v,
    _err = false,
    _end;
  try {
    _end = useTracking(n);
    return (_v = n === 0 ? 1 : n * run(n - 1));
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end) _end(_v, _err);
  }
}
