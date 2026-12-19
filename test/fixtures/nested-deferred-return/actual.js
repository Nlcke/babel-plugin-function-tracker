// @ts-ignore
import { useTracking } from 'tracker';

export function run(name) {
  useTracking('outer');
  if (name) {
    useTracking(name);
    try {
      return 1;
    } finally {
      return 2;
    }
  }
  return 0;
}
