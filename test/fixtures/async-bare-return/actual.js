// @ts-ignore
import { useTracking } from 'tracker';

export async function run(skip) {
  useTracking();
  if (skip) return;
}
