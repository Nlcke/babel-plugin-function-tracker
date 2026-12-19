// @ts-ignore
import { useTracking } from 'tracker';

export function run(mode) {
  if (mode === 0) return 0;
  if (mode === 1) throw new Error('early');
  useTracking();
  return mode;
}
