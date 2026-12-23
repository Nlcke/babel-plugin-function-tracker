// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  let _v,
    _err = false,
    _end2;
  const _end = useTracking('a');
  try {
    await 0;
    _end2 = useTracking('b');
    _v = input;
    if (_v !== null && (typeof _v === 'object' || typeof _v === 'function')) _v = await _v;
    return _v;
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end2) _v = _end2(_v, _err);
    _v = _end(_v, _err);
    if (_err) throw _v;
    return _v;
  }
}
