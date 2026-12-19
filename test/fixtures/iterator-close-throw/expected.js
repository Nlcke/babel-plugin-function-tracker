// @ts-ignore
import { useTracking } from 'tracker';
export function run(items) {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      try {
        for (const item of items) {
          _v = item;
          break _exit;
        }
      } catch {
        _v = void 0;
      }
    }
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
