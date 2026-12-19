// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking();
  return input;
}
