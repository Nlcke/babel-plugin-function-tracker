// @ts-ignore
import { useTracking } from 'tracker';
useTracking();
if (true) {
  const done = true ? useTracking() : null;
  if (true) {
    const _end = useTracking();
    try {
      console.log(done);
      console.log('nice');
      _end(void 0, false);
    } catch (_e) {
      throw _end(_e, true);
    }
  }
  console.log('great');
}
try {
  const _end2 = useTracking();
  _end2(void 0, false);
} catch {}
