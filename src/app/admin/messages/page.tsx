'use client';

import { useEffect, useState } from 'react';
import { signedHeaders } from '../../../lib/signedHeaders';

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
    signedHeaders()
      .then((headers) => fetch('/api/admin/messages', { headers }))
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
        const res = await fetch('/api/admin/messages', {
          method: 'PATCH',
          headers: await signedHeaders(),
          body: JSON.stringify({ id: msg.id }),
        });
        if (res.ok) setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, status: 'read' } : m));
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
    <div className="w-full space-y-6">
      <div>
        <h1 className="kd-title">
          Messages{unreadCount > 0 && (
            <span className="ml-2 rounded-full bg-accent px-2.5 py-0.5 text-sm font-normal text-white">{unreadCount} unread</span>
          )}
        </h1>
      </div>

      {messages.length === 0 ? (
        <div className="rounded-ui border border-hairline bg-page px-6 py-10 text-center">
          <p className="text-sm text-muted">No messages yet.</p>
        </div>
      ) : (
        <div className="kd-inbox">
          {/* List */}
          <div className="kd-card">
            {messages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => handleSelect(msg)}
                className={`${selected?.id === msg.id ? 'is-open' : ''}`}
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
          <div className="kd-card">
            {selected ? (
              <article className="kd-letter">
                <header>
                  <i>{selected.name.slice(0, 1)}</i>
                  <div><h2>{selected.name}</h2><p>{selected.email}</p></div>
                  <time>{formatDateTime(selected.createdAt)}</time>
                </header>
                {selected.subject && <h3>{selected.subject}</h3>}
                <p>{selected.message}</p>
                <a
                  href={`mailto:${selected.email}?subject=Re: ${selected.subject ?? 'Your message'}`}
                  className="btn btn-primary btn-md"
                >
                  <span className="btn-label">Reply via Email</span>
                </a>
              </article>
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
