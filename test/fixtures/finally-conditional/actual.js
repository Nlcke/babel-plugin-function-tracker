// @ts-ignore
import { useTracking } from 'tracker';

export function run(override) {
  useTracking();
  try {
    return 1;
  } finally {
    if (override) return 2;
  }
}
