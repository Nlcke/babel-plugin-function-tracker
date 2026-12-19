// @ts-ignore
import { useTracking } from 'tracker';
const f = () => {
  let _v,
    _err = false,
    _end3,
    _end2;
  try {
    if (true) {
      const _end = useTracking();
      _end(void 0, false);
    }
    console.log('here');
    _end2 = useTracking();
    console.log('there');
    _end3 = useTracking();
    if (Math.random() < 0.5) {
      return (_v = true);
    }
  } catch (_e) {
    _err = true;
    _v = _e;
    throw _e;
  } finally {
    if (_end3) _end3(_v, _err);
    if (_end2) _end2(_v, _err);
  }
};
