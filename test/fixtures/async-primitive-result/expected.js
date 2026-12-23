// @ts-ignore
import { useTracking } from 'tracker';
export async function run(read) {
  let _v,
    _err = false,
    _end;
  try {
    const name = 'task';
    _end = useTracking(name);
    _v = read();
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
}
