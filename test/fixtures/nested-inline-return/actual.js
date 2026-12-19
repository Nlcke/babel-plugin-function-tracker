// @ts-ignore
import { useTracking } from 'tracker';

export function run(read) {
  useTracking('outer');
  if (read) {
    useTracking('inner');
    return read();
  }
  return 0;
}
