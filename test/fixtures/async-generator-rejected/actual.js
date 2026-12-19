// @ts-ignore
import { useTracking } from 'tracker';

export async function* run() {
  useTracking();
  yield 1;
}
