// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  const _end2 = useTracking('outer');
  let _v2;
  try {
    _exit: {
      if (input) {
        let _v,
          _err = false;
        const _end = useTracking('inner');
        try {
          _v2 = _v = input;
          break _exit;
        } catch (_e) {
          _err = true;
          _v = _e;
          throw _e;
        } finally {
          if (!_err && _v !== null && (typeof _v === 'object' || typeof _v === 'function')) {
            _v2 = (async () => {
              try {
                return _end(await _v, false);
              } catch (_e) {
                throw _end(_e, true);
              }
            })();
            break _exit;
          }
          _end(_v, _err);
        }
      }
      _v2 = null;
    }
    if (_v2 !== null && (typeof _v2 === 'object' || typeof _v2 === 'function')) _v2 = await _v2;
  } catch (_e2) {
    throw _end2(_e2, true);
  }
  return _end2(_v2, false);
}
