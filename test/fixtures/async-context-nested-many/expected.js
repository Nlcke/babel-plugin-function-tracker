import { track } from 'tracker';

export async function run(p) {
  {
    let _v,
      _err = false,
      _end2;
    const _end = track('a');
    try {
      _end2 = track('b');
      return (_v = p);
    } catch (_e) {
      _err = true;
      _v = _e;
      throw _e;
    } finally {
      if (!_err && _v !== null && (typeof _v === 'object' || typeof _v === 'function'))
        return (async () => {
          try {
            return (_v = await (_end2 || _end)(_v, null));
          } catch (_e) {
            _err = true;
            _v = _e;
            throw _e;
          } finally {
            if (_end2) _end2(_v, _err);
            _end(_v, _err);
          }
        })();
      if (_end2) _end2(_v, _err);
      _end(_v, _err);
    }
  }
}
