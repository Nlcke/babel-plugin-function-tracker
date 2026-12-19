// @ts-ignore
import { useTracking } from 'tracker';

export async function run(items) {
  useTracking();
  for await (const item of items) {
    return item;
  }
}
