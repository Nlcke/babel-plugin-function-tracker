// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input, release) {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      try {
        _v = input;
        break _exit;
      } finally {
        const _p = _v;
        _v = void 0;
        release();
        _v = _p;
      }
    }
    if (_v !== null && (typeof _v === 'object' || typeof _v === 'function')) _v = await _v;
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
