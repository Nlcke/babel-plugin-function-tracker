// @ts-ignore
import { useTracking } from 'tracker';

export function run(value) {
  const read = () => later;
  useTracking();
  const later = value;
  return read();
}
