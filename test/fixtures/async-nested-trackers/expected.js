// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  const _end2 = useTracking('outer');
  let _v2, _pending;
  try {
    _exit: {
      if (input) {
        let _v,
          _returning,
          _err = false;
        const _end = useTracking('inner');
        try {
          _v2 = ((_pending = true), (_returning = true), (_v = input));
          break _exit;
        } catch (_e) {
          _err = true;
          _v = _e;
          throw _e;
        } finally {
          if (!_err && _v !== null && (typeof _v === 'object' || typeof _v === 'function')) {
            _v2 =
              ((_pending = true),
              (async () => {
                try {
                  return _end(await _v, false);
                } catch (_e) {
                  throw _end(_e, true);
                }
              })());
            break _exit;
          }
          _v = _end(_v, _err);
          if (_err) throw _v;
          if (_returning) {
            _v2 = ((_pending = false), _v);
            break _exit;
          }
        }
      }
      _v2 = ((_pending = false), null);
    }
    if (_pending && _v2 !== null && (typeof _v2 === 'object' || typeof _v2 === 'function'))
      _v2 = await _v2;
  } catch (_e2) {
    throw _end2(_e2, true);
  }
  return _end2(_v2, false);
}
