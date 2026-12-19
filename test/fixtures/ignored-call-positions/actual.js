// @ts-ignore
import { useTracking } from 'tracker';

export function run(register) {
  register(useTracking);
  const end = useTracking('assigned');
  useTracking?.('optional');
  if (useTracking('test')) return end;
}
