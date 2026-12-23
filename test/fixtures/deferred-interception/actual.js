import { useTracking } from 'tracker';

export function run(mode) {
  useTracking('outer', (value) => value + 1);
  if (mode === 'throw') throw 1;
  useTracking('inner', (value) => value * 2);
  try {
    return 3;
  } finally {
    if (mode === 'override') return 5;
  }
}
