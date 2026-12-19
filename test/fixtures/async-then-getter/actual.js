// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking('read');
  return input;
}
