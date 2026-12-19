// @ts-ignore
import { useTracking } from 'tracker';
export const run = async (input) => {
  const _end = useTracking();
  try {
    return _end(await Promise.reject(input), false);
  } catch (_e) {
    throw _end(_e, true);
  }
};
