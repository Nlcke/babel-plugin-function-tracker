// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      try {
        _v = await input;
        break _exit;
      } catch {
        _v = 0;
        break _exit;
      }
    }
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
