// @ts-ignore
import { useTracking } from 'tracker';

export async function run(value) {
  useTracking('outer');
  useTracking('inner');
  return value;
}
