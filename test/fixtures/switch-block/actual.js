// @ts-ignore
import { useTracking } from 'tracker';

export function run(mode) {
  switch (mode) {
    case 0: {
      useTracking('break');
      break;
    }
    case 1: {
      useTracking('return');
      return 2;
    }
    default:
      return 3;
  }
  return 4;
}
