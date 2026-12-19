// @ts-ignore
import { useTracking } from 'tracker';

export const run = async (name, wait) => {
  useTracking(name);
  await wait;
  return name;
};
