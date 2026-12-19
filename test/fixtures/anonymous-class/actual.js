// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  useTracking();
  try {
    return class {};
  } finally {
    void 0;
  }
}
