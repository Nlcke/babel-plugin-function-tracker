// @ts-ignore
import { useTracking } from 'tracker';
export async function run(mode, value) {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      try {
        if (mode === 'literal') {
          _v = 42;
          break _exit;
        }
        if (mode === 'empty') {
          _v = void 0;
          break _exit;
        }
        _v = value;
        break _exit;
      } finally {
        const _p = _v;
        _v = void 0;
        void 0;
        _v = _p;
      }
    }
    if (_v !== null && (typeof _v === 'object' || typeof _v === 'function')) _v = await _v;
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
