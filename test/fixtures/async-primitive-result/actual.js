// @ts-ignore
import { useTracking } from 'tracker';

export async function run(read) {
  const name = 'task';
  useTracking(name);
  return read();
}
