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
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Marketing</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Vendor Email System</h2>
        <p className="text-sm text-[#737373] mt-1">
          Select a pre-written template, preview it personalised for any vendor, then broadcast to a segment or individuals.
        </p>
      </div>

      <div className="flex items-center border border-[#E5E5E5] bg-white w-fit">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-5 py-3 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 transition-colors ${
              tab === key ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="border border-[#E5E5E5] bg-white px-5 py-12 text-sm text-center text-[#737373]">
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
