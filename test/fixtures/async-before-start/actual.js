// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  await input;
  useTracking();
  return 5;
}
