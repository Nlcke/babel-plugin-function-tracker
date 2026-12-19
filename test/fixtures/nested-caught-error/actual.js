// @ts-ignore
import { useTracking } from 'tracker';

export function run(error) {
  useTracking('outer');
  try {
    useTracking('inner');
    throw error;
  } catch {
    return 3;
  }
}
