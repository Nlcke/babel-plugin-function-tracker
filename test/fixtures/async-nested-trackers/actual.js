// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking('outer');
  if (input) {
    useTracking('inner');
    return input;
  }
  return null;
}
