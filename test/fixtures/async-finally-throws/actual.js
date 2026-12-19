// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking();
  try {
    return 1;
  } finally {
    await input;
  }
}
