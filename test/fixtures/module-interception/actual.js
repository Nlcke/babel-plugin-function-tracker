import { useTracking } from 'tracker';

useTracking('outer');
useTracking('inner');
await 0;
throw new Error('boom');
