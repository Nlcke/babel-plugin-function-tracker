// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking('outer');
  function inner() {
    useTracking('sync');
    return input;
  }
  return inner();
}
