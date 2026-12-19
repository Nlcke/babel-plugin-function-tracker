// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  const _end = useTracking();
  let _v;
  try {
    for await (const item of input) {
      _v = item;
      break;
    }
    if (_v !== null && (typeof _v === 'object' || typeof _v === 'function')) _v = await _v;
  } catch (_e) {
    throw _end(_e, true);
  }
  return _end(_v, false);
}
