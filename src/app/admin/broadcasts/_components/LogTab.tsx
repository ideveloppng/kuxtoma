'use client';

import { useEffect, useState } from 'react';
import { getBroadcastLogs } from '../../../../lib/firestore';
import { SEGMENT_LABELS } from '../../../../lib/emailSegments';
import type { BroadcastLog } from '../../../../lib/types';
import { formatDate } from '../../../../lib/firestore';

export default function LogTab() {
  const [logs, setLogs]       = useState<BroadcastLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getBroadcastLogs()
      .then((l) => { setLogs(l); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted">
        Last {logs.length} broadcasts — most recent first
      </p>

      {loading ? (
        <div className="border border-hairline bg-page px-5 py-10 text-sm text-center text-muted">Loading…</div>
      ) : logs.length === 0 ? (
        <div className="border border-hairline bg-page px-5 py-10 text-sm text-center text-muted">
          No broadcasts sent yet.
        </div>
      ) : (
        <div className="border border-hairline bg-page divide-y divide-hairline">
          {/* Header */}
          <div className="px-5 py-3 grid grid-cols-12 gap-4">
            {['Template', 'Segment', 'Recipients', 'Sent By', 'Date'].map((h) => (
              <p key={h} className="text-[9px] font-bold uppercase tracking-widest text-muted col-span-2 last:col-span-2">
                {h}
              </p>
            ))}
          </div>
          {logs.map((log) => (
            <div key={log.id} className="px-5 py-3.5 grid grid-cols-12 gap-4 items-center">
              <p className="text-sm font-bold text-ink col-span-3 truncate">{log.templateName}</p>
              <p className="text-[11px] text-muted col-span-3 truncate capitalize">
                {SEGMENT_LABELS[log.segment as keyof typeof SEGMENT_LABELS] ?? log.segment}
              </p>
              <p className="text-sm font-bold text-ink col-span-2">{log.recipientCount}</p>
              <p className="text-[11px] text-muted col-span-2 truncate">{log.adminEmail}</p>
              <p className="text-[11px] text-muted col-span-2">{formatDate(log.sentAt)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
