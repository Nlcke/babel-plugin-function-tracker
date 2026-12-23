import { useTracking } from 'tracker';
export { a, b, x };
let _end;
let _init;
try {
  _end = useTracking('module');
  _init = await {
    a: 1,
    get b() {
      return a;
    },
  };
} catch (_error) {
  if (_end) _error = _end(_error, true);
  throw _error;
}
let _init2;
try {
  _init2 = _init.a;
} catch (_error2) {
  if (_end) _error2 = _end(_error2, true);
  throw _error2;
}
const a = _init2;
let _init3;
try {
  _init3 = _init.b;
} catch (_error3) {
  if (_end) _error3 = _end(_error3, true);
  throw _error3;
}
const b = _init3;
let _init4;
try {
  _init4 = {};
} catch (_error4) {
  if (_end) _error4 = _end(_error4, true);
  throw _error4;
}
let _init5;
try {
  _init5 = _init4.x;
} catch (_error5) {
  if (_end) _error5 = _end(_error5, true);
  throw _error5;
}
let _init6;
try {
  _init6 =
    _init5 === void 0
      ? {
          ['x']: x,
        }['x']
      : _init5;
} catch (_error6) {
  if (_end) _error6 = _end(_error6, true);
  throw _error6;
}
let x = _init6;
_end(void 0, false);
