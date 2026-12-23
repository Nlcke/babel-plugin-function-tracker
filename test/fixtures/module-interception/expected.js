import { useTracking } from 'tracker';
let _end, _end2;
try {
  _end = useTracking('outer');
  _end2 = useTracking('inner');
  await 0;
  throw new Error('boom');
} catch (_error) {
  if (_end2) _error = _end2(_error, true);
  if (_end) _error = _end(_error, true);
  throw _error;
}
_end2(void 0, false);
_end(void 0, false);
