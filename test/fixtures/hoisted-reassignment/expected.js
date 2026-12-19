// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  let _v,
    _err = false,
    _end;
  try {
    var self = function () {
      return self;
    };
    _end = useTracking();
    var self;
    const old = self;
    self = 9;
    return (_v = old());
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end) _end(_v, _err);
  }
}
