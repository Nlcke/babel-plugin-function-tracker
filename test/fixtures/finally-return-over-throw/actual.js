// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  useTracking();
  try {
    throw 0;
  } finally {
    return 42;
  }
}
