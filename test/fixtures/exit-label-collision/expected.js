// @ts-ignore
import { useTracking } from 'tracker';
export function run(input) {
  const _end = useTracking();
  let _v;
  try {
    _exit2: {
      _exit: for (const n of input) {
        if (n < 0) continue _exit;
        if (n > 0) {
          _v = n;
          break _exit2;
        }
        break _exit;
      }
      _v = 0;
    }
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
