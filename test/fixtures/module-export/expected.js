import { track } from 'tracker';
export { value };
let _end;
let _init;
try {
  _end = track('m');
  _init = await _end(load(), null);
} catch (_error) {
  if (_end) _error = _end(_error, true);
  throw _error;
}
let value = _init;
export function inc() {
  value++;
}
_end(void 0, false);
