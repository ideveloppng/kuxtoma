'use client';

import { useEffect, useState } from 'react';

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject?: string;
  message: string;
  status: 'unread' | 'read';
  createdAt: number | null;
}

export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const [markingReadIds, setMarkingReadIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch('/api/admin/messages')
      .then((r) => r.json())
      .then((data) => {
        if (data.messages) setMessages(data.messages);
        else setError(data.error ?? 'Failed to load messages');
      })
      .catch(() => setError('Failed to load messages'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSelect(msg: ContactMessage) {
    setSelected(msg);
    if (msg.status === 'unread' && !markingReadIds.has(msg.id)) {
      setMarkingReadIds((prev) => new Set(prev).add(msg.id));
      try {
        await fetch('/api/admin/messages', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: msg.id }),
        });
        setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, status: 'read' } : m));
      } finally {
        setMarkingReadIds((prev) => { const next = new Set(prev); next.delete(msg.id); return next; });
      }
    }
  }

  const unreadCount = messages.filter((m) => m.status === 'unread').length;

  function formatDate(ts: number | null) {
    if (!ts) return '';
    return new Date(ts).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateTime(ts: number | null) {
    if (!ts) return '';
    return new Date(ts).toLocaleString('en-NG');
  }

  if (loading) {
    return <div className="text-sm text-muted">Loading...</div>;
  }

  if (error) {
    return (
      <div className="rounded-ui border border-danger/30 bg-danger/10 px-5 py-4 text-sm text-danger-strong">
        {error}
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl space-y-6">
      <div>
        <p className="field-label mb-1">Admin</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">
          Messages{unreadCount > 0 && (
            <span className="ml-2 rounded-full bg-accent px-2.5 py-0.5 text-sm font-normal text-white">{unreadCount} unread</span>
          )}
        </h2>
      </div>

      {messages.length === 0 ? (
        <div className="rounded-ui border border-hairline bg-page px-6 py-10 text-center">
          <p className="text-sm text-muted">No messages yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-ui bg-hairline lg:grid-cols-2">
          {/* List */}
          <div className="max-h-[600px] divide-y divide-hairline overflow-y-auto bg-page">
            {messages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => handleSelect(msg)}
                className={`w-full px-5 py-4 text-left transition-colors hover:bg-soft ${selected?.id === msg.id ? 'bg-soft' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className={`truncate text-sm ${msg.status === 'unread' ? 'font-medium text-ink' : 'font-normal text-ink'}`}>
                      {msg.name}
                    </p>
                    <p className="truncate text-[0.8125rem] text-muted">{msg.email}</p>
                    {msg.subject && <p className="mt-0.5 truncate text-[0.8125rem] text-muted">{msg.subject}</p>}
                  </div>
                  <div className="flex flex-shrink-0 flex-col items-end gap-1">
                    {msg.status === 'unread' && <span className="h-2 w-2 rounded-full bg-accent" />}
                    <p className="text-[0.75rem] text-muted">{formatDate(msg.createdAt)}</p>
                  </div>
                </div>
                <p className="mt-1 line-clamp-2 text-[0.8125rem] text-muted">{msg.message}</p>
              </button>
            ))}
          </div>

          {/* Detail */}
          <div className="bg-page">
            {selected ? (
              <div className="space-y-4 px-6 py-6">
                <div>
                  <p className="field-label mb-3">Message Detail</p>
                  <p className="text-lg font-medium tracking-tight text-ink">{selected.name}</p>
                  <p className="text-sm text-muted">{selected.email}</p>
                </div>
                {selected.subject && (
                  <div>
                    <p className="field-label mb-1">Subject</p>
                    <p className="text-sm text-ink">{selected.subject}</p>
                  </div>
                )}
                <div>
                  <p className="field-label mb-1">Date</p>
                  <p className="text-sm text-muted">{formatDateTime(selected.createdAt)}</p>
                </div>
                <div>
                  <p className="field-label mb-2">Message</p>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{selected.message}</p>
                </div>
                <a
                  href={`mailto:${selected.email}?subject=Re: ${selected.subject ?? 'Your message'}`}
                  className="btn btn-primary btn-sm mt-2"
                >
                  <span className="btn-label">Reply via Email</span>
                </a>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center px-6 py-16 text-center">
                <p className="text-sm text-muted">Select a message to read it.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
