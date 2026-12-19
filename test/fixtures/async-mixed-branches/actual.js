// @ts-ignore
import { useTracking } from 'tracker';

export async function run(mode, value) {
  useTracking();
  try {
    if (mode === 'literal') return 42;
    if (mode === 'empty') return;
    return value;
  } finally {
    void 0;
  }
}
