// @ts-ignore
import { useTracking } from 'tracker';
export function run(groups) {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      for (const group of groups) {
        for (const value of group)
          if (value) {
            _v = value;
            break _exit;
          }
      }
      _v = null;
    }
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
