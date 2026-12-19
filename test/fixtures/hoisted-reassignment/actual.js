// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  useTracking();
  var self;
  function self() {
    return self;
  }
  const old = self;
  self = 9;
  return old();
}
