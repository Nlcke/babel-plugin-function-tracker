// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      try {
        throw 0;
      } finally {
        _v = 42;
        break _exit;
      }
    }
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
