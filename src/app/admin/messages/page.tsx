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
    return <div className="text-sm text-[#737373]">Loading...</div>;
  }

  if (error) {
    return (
      <div className="border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full max-w-4xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
          Messages{unreadCount > 0 && (
            <span className="ml-2 text-sm font-normal text-white bg-accent px-2 py-0.5">{unreadCount} unread</span>
          )}
        </h2>
      </div>

      {messages.length === 0 ? (
        <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center">
          <p className="text-sm text-[#737373]">No messages yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-[#E5E5E5]">
          {/* List */}
          <div className="bg-white divide-y divide-[#E5E5E5] overflow-y-auto max-h-[600px]">
            {messages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => handleSelect(msg)}
                className={`w-full text-left px-5 py-4 transition-colors hover:bg-[#F9F9F9] ${selected?.id === msg.id ? 'bg-[#F5F5F5]' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className={`text-sm truncate ${msg.status === 'unread' ? 'font-bold text-[#0A0A0A]' : 'font-medium text-[#0A0A0A]'}`}>
                      {msg.name}
                    </p>
                    <p className="text-[11px] text-[#737373] truncate">{msg.email}</p>
                    {msg.subject && <p className="text-[11px] text-[#AAAAAA] truncate mt-0.5">{msg.subject}</p>}
                  </div>
                  <div className="flex-shrink-0 flex flex-col items-end gap-1">
                    {msg.status === 'unread' && <span className="w-2 h-2 rounded-full bg-accent" />}
                    <p className="text-[10px] text-[#AAAAAA]">{formatDate(msg.createdAt)}</p>
                  </div>
                </div>
                <p className="text-[11px] text-[#737373] mt-1 line-clamp-2">{msg.message}</p>
              </button>
            ))}
          </div>

          {/* Detail */}
          <div className="bg-white">
            {selected ? (
              <div className="px-6 py-6 space-y-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-3">Message Detail</p>
                  <p className="text-lg font-bold tracking-tight text-[#0A0A0A]">{selected.name}</p>
                  <p className="text-sm text-[#737373]">{selected.email}</p>
                </div>
                {selected.subject && (
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Subject</p>
                    <p className="text-sm text-[#0A0A0A]">{selected.subject}</p>
                  </div>
                )}
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Date</p>
                  <p className="text-sm text-[#737373]">{formatDateTime(selected.createdAt)}</p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-2">Message</p>
                  <p className="text-sm text-[#0A0A0A] leading-relaxed whitespace-pre-wrap">{selected.message}</p>
                </div>
                <a
                  href={`mailto:${selected.email}?subject=Re: ${selected.subject ?? 'Your message'}`}
                  className="inline-block mt-2 bg-black text-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.18em] hover:bg-black/80 transition-colors"
                >
                  Reply via Email
                </a>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center px-6 py-16 text-center">
                <p className="text-sm text-[#737373]">Select a message to read it.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
