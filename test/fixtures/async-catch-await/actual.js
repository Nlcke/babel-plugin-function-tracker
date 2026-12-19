// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking();
  try {
    return await input;
  } catch {
    return 0;
  }
}
