import { useTracking } from 'tracker';

export function run() {
  outer: for (let i = 0; i < 3; i++) {
    useTracking(i);
    try {
      return 1;
    } finally {
      if (i === 0) continue outer;
      break outer;
    }
  }
  return 2;
}
