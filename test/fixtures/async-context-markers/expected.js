import { track } from 'tracker';
export async function run(p, q, xs) {
  let _v,
    _err = false,
    _end2;
  const _end = track('outer');
  try {
    await _end(p, null);
    _end2 = track(await _end(q, null));
    for await (const x of (_end2 || _end)(xs, null)) {
      await (_end2 || _end)(x, null);
      break;
    }
    _v = p;
    if (_v !== null && (typeof _v === 'object' || typeof _v === 'function'))
      _v = await (_end2 || _end)(_v, null);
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
