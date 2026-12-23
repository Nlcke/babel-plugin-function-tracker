import { useTracking } from 'tracker';
let _end;
try {
  _end = useTracking('module');
  {
    await using resource = null;
  }
} catch (_error) {
  if (_end) _error = _end(_error, true);
  throw _error;
}
_end(void 0, false);
