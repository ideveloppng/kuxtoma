'use client';

import { useEffect, useState } from 'react';
import { getEmailTemplates, seedEmailTemplates } from '../../../lib/firestore';
import { INITIAL_EMAIL_TEMPLATES } from '../../../lib/initialEmailTemplates';
import type { EmailTemplate } from '../../../lib/types';
import SendTab      from './_components/SendTab';
import TemplatesTab from './_components/TemplatesTab';
import LogTab       from './_components/LogTab';

type Tab = 'send' | 'templates' | 'log';

export default function BroadcastsPage() {
  const [tab, setTab]             = useState<Tab>('send');
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    async function load() {
      try {
        let list = await getEmailTemplates();
        // Auto-seed on first use — no button required
        if (list.length === 0) {
          await seedEmailTemplates(INITIAL_EMAIL_TEMPLATES);
          list = await getEmailTemplates();
        }
        setTemplates(list);
      } catch (err) {
        console.error('[templates load]', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function handleUpdated(updated: EmailTemplate) {
    setTemplates((prev) => prev.map((t) => t.id === updated.id ? updated : t));
  }
  function handleCreated(created: EmailTemplate) {
    setTemplates((prev) => [...prev, created].sort((a, b) => a.sortOrder - b.sortOrder));
  }
  function handleDeleted(id: string) {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  }

  const TABS: { key: Tab; label: string }[] = [
    { key: 'send',      label: 'Compose & Send' },
    { key: 'templates', label: `Templates (${templates.length})` },
    { key: 'log',       label: 'Sent Log' },
  ];

  return (
    <div className="w-full space-y-6">
      <div>
        <p className="field-label mb-1">Marketing</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Vendor Email System</h2>
        <p className="mt-1 text-sm text-muted">
          Select a pre-written template, preview it personalised for any vendor, then broadcast to a segment or individuals.
        </p>
      </div>

      <div role="tablist" aria-label="Broadcasts" className="ui-round inline-flex w-fit gap-1 rounded-full bg-soft p-1">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-1.5 text-[0.8125rem] font-medium transition-colors ${
              tab === key ? 'bg-ink text-page' : 'text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-ui border border-hairline bg-page px-5 py-12 text-center text-sm text-muted">
          Loading templates…
        </div>
      ) : (
        <>
          {tab === 'send'      && <SendTab templates={templates} />}
          {tab === 'templates' && (
            <TemplatesTab
              templates={templates}
              onUpdated={handleUpdated}
              onCreated={handleCreated}
              onDeleted={handleDeleted}
            />
          )}
          {tab === 'log' && <LogTab />}
        </>
      )}
    </div>
  );
}
