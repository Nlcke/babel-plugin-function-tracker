// @ts-ignore
import { useTracking } from 'tracker';
{
  const _end = useTracking();
  try {
    await task();
    _end(void 0, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
