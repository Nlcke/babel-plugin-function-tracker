// @ts-ignore
import { useTracking } from 'tracker';

export function run() {
  outer: for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      useTracking(i);
      if (i === 0) continue outer;
      break outer;
    }
  }
  return 4;
}
