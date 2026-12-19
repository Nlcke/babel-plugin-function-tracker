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
      useTracking();
      return super.value + this.#n;
    }
  }
  return new Child().read();
}
