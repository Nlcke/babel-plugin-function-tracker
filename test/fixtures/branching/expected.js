// @ts-ignore
import { useTracking } from 'tracker';
const getTrue = () => true;
const getFalse = () => false;
const getFromIf = () => {
  const _end = useTracking();
  try {
    if (Math.random() < 0.5) {
      return _end(getTrue(), false);
    } else {
      return _end(getFalse(), false);
    }
  } catch (_e) {
    throw _end(_e, true);
  }
};
const getFromTernaryOperator = () => {
  const _end2 = useTracking();
  try {
    return _end2(Math.random() < 0.5 ? getTrue() : getFalse(), false);
  } catch (_e2) {
    throw _end2(_e2, true);
  }
};
