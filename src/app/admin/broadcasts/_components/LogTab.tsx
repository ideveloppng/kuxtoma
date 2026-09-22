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
      <p className="field-label">
        Last {logs.length} broadcasts, most recent first
      </p>

      {loading ? (
        <div className="rounded-ui border border-hairline bg-page px-5 py-10 text-center text-sm text-muted">Loading…</div>
      ) : logs.length === 0 ? (
        <div className="rounded-ui border border-hairline bg-page px-5 py-10 text-center text-sm text-muted">
          No broadcasts sent yet.
        </div>
      ) : (
        <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
          {/* Header */}
          <div className="grid grid-cols-12 gap-4 px-5 py-3">
            {['Template', 'Segment', 'Recipients', 'Sent By', 'Date'].map((h) => (
              <p key={h} className="field-label col-span-2 last:col-span-2">
                {h}
              </p>
            ))}
          </div>
          {logs.map((log) => (
            <div key={log.id} className="grid grid-cols-12 items-center gap-4 px-5 py-3.5">
              <p className="col-span-3 truncate text-sm font-medium text-ink">{log.templateName}</p>
              <p className="col-span-3 truncate text-[0.8125rem] capitalize text-muted">
                {SEGMENT_LABELS[log.segment as keyof typeof SEGMENT_LABELS] ?? log.segment}
              </p>
              <p className="col-span-2 text-sm font-medium tnum text-ink">{log.recipientCount}</p>
              <p className="col-span-2 truncate text-[0.8125rem] text-muted">{log.adminEmail}</p>
              <p className="col-span-2 text-[0.8125rem] text-muted">{formatDate(log.sentAt)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
