// @ts-ignore
import { useTracking } from 'tracker';
{
  let _v, _err = false;
  const _end = useTracking();
  try {
    for await (const item of items) {
      read(item);
    }
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    _end(_v, _err);
  }
}
