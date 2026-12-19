// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking();
  await 0;
  throw input;
}
