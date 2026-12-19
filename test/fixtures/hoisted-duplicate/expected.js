// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  let _v,
    _err = false,
    _end;
  try {
    var get = function () {
      return 2;
    };
    _end = useTracking();
    return (_v = get());
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end) _end(_v, _err);
  }
}
