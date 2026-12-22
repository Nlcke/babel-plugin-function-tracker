import { track } from 'tracker';

export async function run(p, q) {
  track('outer');
  async function inner() {
    track('inner');
    return await p;
  }
  async function other() {
    await p;
  }
  const f = async () => await p;
  class C {
    async [await q]() {
      await p;
    }
  }
  const obj = {
    async [await p]() {
      await q;
    },
  };
  return inner();
}
