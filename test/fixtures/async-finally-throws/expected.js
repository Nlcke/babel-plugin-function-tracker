// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      try {
        _v = 1;
        break _exit;
      } finally {
        const _p = _v;
        _v = void 0;
        await input;
        _v = _p;
      }
    }
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
