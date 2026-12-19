// @ts-ignore
import { useTracking } from 'tracker';
export async function run(input) {
  const _end = useTracking();
  try {
    await 0;
    throw input;
  } catch (_e) {
    throw _end(_e, true);
  }
}
