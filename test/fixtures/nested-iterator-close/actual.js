// @ts-ignore
import { useTracking } from 'tracker';

export function run(items) {
  useTracking('outer');
  for (const item of items) {
    useTracking('inner');
    return item;
  }
}
