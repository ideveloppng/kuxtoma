'use client';

import { useEffect, useState } from 'react';
import { getEmailTemplates } from '../../../lib/firestore';
import type { EmailTemplate } from '../../../lib/types';
import SendTab      from './_components/SendTab';
import TemplatesTab from './_components/TemplatesTab';
import LogTab       from './_components/LogTab';

type Tab = 'send' | 'templates' | 'log';

export default function BroadcastsPage() {
  const [tab, setTab]               = useState<Tab>('send');
  const [templates, setTemplates]   = useState<EmailTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);

  useEffect(() => {
    getEmailTemplates()
      .then((t) => { setTemplates(t); setTemplatesLoading(false); })
      .catch(() => setTemplatesLoading(false));
  }, []);

  function handleTemplateSaved(updated: EmailTemplate) {
    setTemplates((prev) => prev.map((t) => t.id === updated.id ? updated : t));
  }

  const TABS: { key: Tab; label: string }[] = [
    { key: 'send',      label: 'Compose & Send' },
    { key: 'templates', label: 'Templates' },
    { key: 'log',       label: 'Sent Log' },
  ];

  return (
    <div className="space-y-6 w-full">
      {/* Header */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Marketing</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Vendor Email System</h2>
        <p className="text-sm text-[#737373] mt-1">
          Select a pre-written template, preview it personalised for any vendor, then broadcast to a segment or individuals.
        </p>
      </div>

      {/* Tab bar */}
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
            {key === 'templates' && templates.length > 0 && (
              <span className="ml-1.5 opacity-70">({templates.length})</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {templatesLoading ? (
        <div className="border border-[#E5E5E5] bg-white px-5 py-12 text-sm text-center text-[#737373]">
          Loading templates…
        </div>
      ) : (
        <>
          {tab === 'send'      && <SendTab templates={templates} />}
          {tab === 'templates' && (
            <TemplatesTab
              templates={templates}
              onTemplatesSaved={handleTemplateSaved}
              onSeeded={setTemplates}
            />
          )}
          {tab === 'log'       && <LogTab />}
        </>
      )}
    </div>
  );
}
