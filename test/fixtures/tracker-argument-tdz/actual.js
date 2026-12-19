// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  useTracking(name);
  const name = 'late';
  return name;
}
