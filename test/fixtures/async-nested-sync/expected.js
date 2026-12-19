// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  const _end2 = useTracking('outer');
  try {
    function inner() {
      const _end = useTracking('sync');
      try {
        return _end(input, false);
      } catch (_e) {
        throw _end(_e, true);
      }
    }
    return _end2(await inner(), false);
  } catch (_e2) {
    throw _end2(_e2, true);
  }
}
