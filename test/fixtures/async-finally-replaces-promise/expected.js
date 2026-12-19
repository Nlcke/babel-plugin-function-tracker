// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      try {
        _v = input;
        break _exit;
      } finally {
        _v = 42;
        break _exit;
      }
    }
    if (_v !== null && (typeof _v === 'object' || typeof _v === 'function')) _v = await _v;
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
