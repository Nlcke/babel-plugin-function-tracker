// @ts-ignore
import { useTracking } from 'tracker';
export const run = async (name, wait) => {
  let _v,
    _err = false,
    _end;
  try {
    _end = useTracking(name);
    await wait;
    _v = name;
    if (_end && _v !== null && (typeof _v === 'object' || typeof _v === 'function')) _v = await _v;
    return _v;
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end) _v = _end(_v, _err);
    if (_err) throw _v;
    return _v;
  }
};
