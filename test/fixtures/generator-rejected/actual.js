// @ts-ignore
import { useTracking } from 'tracker';

export function* run() {
  useTracking();
  yield 1;
}
