// @ts-ignore
import { useTracking } from 'tracker';

{
  useTracking();
  for await (const item of items) {
    read(item);
  }
}
