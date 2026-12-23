import { track } from 'tracker';
export async function run(p) {
  {
    let _v,
      _returning,
      _err = false,
      _end2;
    const _end = track('a');
    try {
      _end2 = track('b', (value) => value * 2);
      return ((_returning = true), (_v = p));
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
            if (_end2) _v = _end2(_v, _err);
            _v = _end(_v, _err);
            if (_err) throw _v;
            if (_returning) return _v;
          }
        })();
      if (_end2) _v = _end2(_v, _err);
      _v = _end(_v, _err);
      if (_err) throw _v;
      if (_returning) return _v;
    }
  }
}
