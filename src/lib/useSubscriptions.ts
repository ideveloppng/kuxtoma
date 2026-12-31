import { useEffect, useState } from 'react';
import { getSubscriptionsOn } from './firestore';

/** Are subscriptions switched on? Null until known. If it can't be read, plans keep working as normal. */
export function useSubscriptions(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let here = true;
    getSubscriptionsOn().catch(() => true).then((v) => { if (here) setOn(v); });
    return () => { here = false; };
  }, []);
  return on;
}
