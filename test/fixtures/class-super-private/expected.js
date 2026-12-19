// @ts-ignore
import { useTracking } from 'tracker';
export function run() {
  class Base {
    get value() {
      return 2;
    }
  }
  class Child extends Base {
    #n = 3;
    read() {
      const _end = useTracking();
      try {
        return _end(super.value + this.#n, false);
      } catch (_e) {
        throw _end(_e, true);
      }
    }
  }
  return new Child().read();
}
