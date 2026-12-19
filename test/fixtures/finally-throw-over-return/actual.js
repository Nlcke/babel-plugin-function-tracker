// @ts-ignore
import { useTracking } from 'tracker';

export function run(error) {
  useTracking();
  try {
    return 1;
  } finally {
    throw error;
  }
}
