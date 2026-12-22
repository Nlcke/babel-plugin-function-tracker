import { track } from 'tracker';

export async function run(p, q, xs) {
  track('outer');
  await p;
  track(await q);
  for await (const x of xs) {
    await x;
    break;
  }
  return p;
}
