// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking();
  try {
    return input;
  } finally {
    return 42;
  }
}
