// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  'use strict';

  const _end = useTracking();
  try {
    return _end(this, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
