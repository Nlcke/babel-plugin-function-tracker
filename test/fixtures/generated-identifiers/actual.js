// @ts-ignore
import { useTracking } from 'tracker';

export function run(_end, _e) {
  const _v = 2,
    _err = 3,
    _p = 4;
  useTracking('test');
  try {
    return _end + _e + _v + _err + _p;
  } finally {
    void _p;
  }
}
