// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking('a');
  await 0;
  useTracking('b');
  return input;
}
