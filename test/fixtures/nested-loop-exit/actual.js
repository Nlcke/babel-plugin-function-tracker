// @ts-ignore
import { useTracking } from 'tracker';

export function run(groups) {
  useTracking();
  for (const group of groups) {
    for (const value of group) if (value) return value;
  }
  return null;
}
