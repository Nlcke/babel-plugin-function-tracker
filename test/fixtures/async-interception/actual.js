import { useTracking } from 'tracker';

export async function run(p) {
  useTracking('outer', (value) => value + 1);
  useTracking('inner', (value) => value * 2);
  return p;
}
