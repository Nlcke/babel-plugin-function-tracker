// @ts-ignore
import { useTracking } from 'tracker';
export async function run(items) {
  const _end = useTracking();
  let _v;
  try {
    _exit: {
      for await (const item of items) {
        _v = item;
        break _exit;
      }
      _v = 0;
    }
    if (_v !== null && (typeof _v === 'object' || typeof _v === 'function')) _v = await _v;
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
