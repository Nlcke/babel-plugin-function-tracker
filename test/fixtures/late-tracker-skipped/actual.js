// @ts-ignore
import { useTracking } from 'tracker';

export function run(skip) {
  useTracking('outer');
  if (skip) return 1;
  useTracking('inner');
  return 2;
}
