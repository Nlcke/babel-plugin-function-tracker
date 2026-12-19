// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  for (let i = 0; i < 2; i++) {
    useTracking(i);
    try {
      throw i;
    } finally {
      continue;
    }
  }
}
