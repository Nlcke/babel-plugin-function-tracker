// @ts-ignore
import { useTracking } from 'tracker';

export async function run(input) {
  useTracking();
  for await (const item of input) return item;
}
