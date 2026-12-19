// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  useTracking('outer');
  try {
    return 42;
  } finally {
    useTracking('inner');
  }
}
