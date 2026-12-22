import { track } from 'tracker';

export async function run(p, q) {
  const _end2 = track('outer');
  try {
    async function inner() {
      const _end = track('inner');
      try {
        return _end(await _end(p, null), false);
      } catch (_e) {
        throw _end(_e, true);
      }
    }
    async function other() {
      await p;
    }
    const f = async () => await p;
    class C {
      async [await _end2(q, null)]() {
        await p;
      }
    }
    const obj = {
      async [await _end2(p, null)]() {
        await q;
      },
    };
    return _end2(await _end2(inner(), null), false);
  } catch (_e2) {
    throw _end2(_e2, true);
  }
}
