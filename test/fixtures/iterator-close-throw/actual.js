// @ts-ignore
import { useTracking } from 'tracker';

export function run(items) {
  useTracking();
  try {
    for (const item of items) return item;
  } catch {}
}
