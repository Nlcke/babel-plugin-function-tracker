// @ts-ignore
import { useTracking } from 'tracker';

export function run(groups) {
  useTracking();
  for (const group of groups) for (const item of group) return item;
}
