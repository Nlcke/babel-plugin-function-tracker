// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  let _v,
    _err = false,
    _end;
  try {
    await input;
    _end = useTracking();
    return (_v = 5);
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end) _end(_v, _err);
  }
}
