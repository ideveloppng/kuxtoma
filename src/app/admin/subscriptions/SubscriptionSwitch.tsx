'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../components/ConfirmProvider';
import { getSubscriptionsOn, saveSubscriptionsOn } from '../../../lib/firestore';

export default function SubscriptionSwitch() {
  const confirm = useConfirm();
  const [on, setOn] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSubscriptionsOn().then(setOn).catch(() => toast.error('Could not load the subscription setting'));
  }, []);

  async function change(next: boolean) {
    const ok = await confirm(next
      ? {
          title: 'Turn subscriptions on?',
          message: 'Every shop goes back to the limits of its own plan. Shops without a paid plan lose online payments and custom domains, and can only add products up to 20. Nothing they made is deleted.',
          confirmLabel: 'Turn on',
        }
      : {
          title: 'Turn subscriptions off?',
          message: 'Every shop gets every feature free, and nobody can buy a plan. Shops that already paid keep their plan for when you turn this back on.',
          confirmLabel: 'Turn off',
        });
    if (!ok) return;
    setSaving(true);
    try {
      await saveSubscriptionsOn(next);
      setOn(next);
      toast.success(next ? 'Subscriptions are on' : 'Subscriptions are off');
    } catch {
      toast.error('Could not save. Nothing changed.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-ui border border-hairline bg-page">
      <label className="flex cursor-pointer items-center justify-between gap-5 px-6 py-5">
      <span>
        <span className="field-label block text-ink">Subscriptions{on === null ? '' : on ? ' are on' : ' are off'}</span>
        <span className="mt-1 block text-[0.8125rem] text-muted">
          {on === false
            ? 'Every shop has every feature free. Nobody can buy a plan.'
            : 'Shops get the features of the plan they are on. Turn this off to give everyone everything.'}
        </span>
      </span>
      <input
        type="checkbox"
        className="kd-switch flex-shrink-0"
        aria-label="Subscriptions"
        checked={on ?? true}
        disabled={on === null || saving}
        onChange={(e) => change(e.target.checked)}
      />
      </label>
    </div>
  );
}
