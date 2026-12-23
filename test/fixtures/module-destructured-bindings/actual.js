import { useTracking } from 'tracker';

useTracking('module');
export const { a, b } = await {
  a: 1,
  get b() {
    return a;
  },
};
export let { x = x } = {};
