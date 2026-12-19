// @ts-ignore
import { useTracking } from 'tracker';

export const run = async (input) => {
  useTracking();
  return Promise.reject(input);
};
