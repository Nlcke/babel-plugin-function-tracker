// @ts-ignore
import { useTracking } from 'tracker';

export function run(input) {
  useTracking();
  _exit: for (const n of input) {
    if (n < 0) continue _exit;
    if (n > 0) return n;
    break _exit;
  }
  return 0;
}
