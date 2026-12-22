import { track } from 'tracker';

export async function run(p) {
  {
    track('a');
    track('b');
    return p;
  }
}
