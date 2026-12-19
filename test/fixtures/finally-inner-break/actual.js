// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  useTracking();
  try {
    return 1;
  } finally {
    while (true) {
      try {
        return 2;
      } finally {
        break;
      }
    }
  }
}
