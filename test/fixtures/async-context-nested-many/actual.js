import { track } from 'tracker';

export async function run(p) {
  {
    track('a');
    track('b', (value) => value * 2);
    return p;
  }
}
