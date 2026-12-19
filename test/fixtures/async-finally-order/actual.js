// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input, release) {
  useTracking();
  try {
    return input;
  } finally {
    release();
  }
}
