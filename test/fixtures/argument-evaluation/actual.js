// @ts-ignore
import { useTracking } from 'tracker';

export function run(next) {
  useTracking(next());
  return next();
}
