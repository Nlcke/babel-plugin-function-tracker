// @ts-ignore
import { useTracking } from 'tracker';

export function run(input) {
  useTracking();
  try {
    throw input;
  } catch (useTracking) {
    useTracking();
    return 2;
  }
}
