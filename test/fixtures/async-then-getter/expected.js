// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  const _end = useTracking('read');
  try {
    return _end(await input, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
