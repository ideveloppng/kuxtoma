'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, getAppointments, updateAppointmentStatus } from '../../../../lib/firestore';
import type { Appointment, AppointmentStatus } from '../../../../lib/types';
import toast from 'react-hot-toast';

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  confirmed:   'Confirmed',
  in_progress: 'In Progress',
  completed:   'Completed',
  cancelled:   'Cancelled',
  no_show:     'No Show',
};

const STATUS_COLORS: Record<AppointmentStatus, string> = {
  confirmed:   'bg-accent/15 text-accent-strong',
  in_progress: 'bg-accent/15 text-accent-strong',
  completed:   'bg-success/15 text-success-strong',
  cancelled:   'bg-danger/15 text-danger-strong',
  no_show:     'bg-soft text-muted',
};

const STATUS_NEXT: Record<AppointmentStatus, AppointmentStatus[]> = {
  confirmed:   ['in_progress', 'cancelled', 'no_show'],
  in_progress: ['completed', 'no_show'],
  completed:   [],
  cancelled:   [],
  no_show:     [],
};

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export default function SalonAppointmentsPage() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | 'all'>('all');
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setAppointments(await getAppointments(s.id));
      setLoading(false);
    });
  }, [user]);

  async function handleStatusUpdate(apt: Appointment, status: AppointmentStatus) {
    setUpdating(apt.id);
    try {
      await updateAppointmentStatus(storeId, apt.id, status);
      setAppointments((prev) => prev.map((a) => a.id === apt.id ? { ...a, status } : a));
      toast.success(`Appointment marked as ${STATUS_LABELS[status]}`);
    } catch {
      toast.error('Failed to update status.');
    } finally {
      setUpdating('');
    }
  }

  const filtered = appointments.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (filterDate && a.date !== filterDate) return false;
    return true;
  });

  // Group by date
  const grouped = filtered.reduce<Record<string, Appointment[]>>((acc, a) => {
    acc[a.date] = acc[a.date] ? [...acc[a.date], a] : [a];
    return acc;
  }, {});

  const sortedDates = Object.keys(grouped).sort();

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div>
        <p className="field-label mb-1">Salon</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Appointments</h2>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label className="field-label">Date</label>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="rounded-ui border border-hairline bg-page px-3 py-2 text-sm focus:border-ink focus:outline-none"
          />
        </div>
        <button
          onClick={() => setFilterDate(today)}
          className="self-end rounded-full border border-hairline px-3.5 py-2 text-[0.75rem] font-medium text-muted transition-colors hover:border-ink hover:text-ink"
        >
          Today
        </button>
        <button
          onClick={() => setFilterDate('')}
          className="self-end rounded-full border border-hairline px-3.5 py-2 text-[0.75rem] font-medium text-muted transition-colors hover:border-ink hover:text-ink"
        >
          All Dates
        </button>
        <div className="flex flex-col gap-1">
          <label className="field-label">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as AppointmentStatus | 'all')}
            className="rounded-ui border border-hairline bg-page px-3 py-2 text-sm focus:border-ink focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {(Object.keys(STATUS_LABELS) as AppointmentStatus[]).map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
        </div>
      </div>

      {sortedDates.length === 0 ? (
        <div className="rounded-ui border border-dashed border-hairline px-6 py-10 text-center">
          <p className="mb-1 text-sm font-medium text-ink">No appointments</p>
          <p className="text-xs text-muted">Appointments booked through your storefront will appear here.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {sortedDates.map((date) => (
            <div key={date}>
              <div className="mb-3 flex items-center gap-3">
                <p className="field-label text-ink">{formatDate(date)}</p>
                {date === today && <span className="rounded-full bg-ink px-2.5 py-0.5 text-[0.6875rem] font-medium text-page">Today</span>}
              </div>
              <div className="space-y-2">
                {grouped[date].sort((a, b) => a.startTime.localeCompare(b.startTime)).map((apt) => (
                  <div key={apt.id} className="flex items-start gap-4 rounded-ui border border-hairline bg-page px-4 py-4">
                    <div className="min-w-[52px] flex-shrink-0 text-center">
                      <p className="text-lg font-medium leading-none text-ink tnum">{apt.startTime}</p>
                      <p className="text-[0.75rem] tnum text-muted">{apt.endTime}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-ink">{apt.serviceName}</p>
                        <span className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium ${STATUS_COLORS[apt.status]}`}>
                          {STATUS_LABELS[apt.status]}
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        {apt.customerName}
                        <span className="mx-1.5">·</span>
                        ₦{apt.servicePrice.toLocaleString()}
                        <span className="mx-1.5">·</span>
                        {apt.serviceDurationMinutes} min
                        {apt.depositPaid && <span className="ml-1.5 font-medium text-success-strong">· Deposit paid</span>}
                      </p>
                      {apt.customerNote && <p className="mt-0.5 text-xs italic text-muted">&ldquo;{apt.customerNote}&rdquo;</p>}
                      <div className="mt-1.5 flex flex-wrap items-center gap-3">
                        <a href={`mailto:${apt.customerEmail}`} className="text-[0.75rem] font-medium text-muted hover:text-ink">{apt.customerEmail}</a>
                        {apt.customerPhone && <a href={`tel:${apt.customerPhone}`} className="text-[0.75rem] text-muted hover:text-ink">{apt.customerPhone}</a>}
                      </div>
                    </div>
                    {STATUS_NEXT[apt.status].length > 0 && (
                      <div className="flex flex-shrink-0 flex-col gap-1.5">
                        {STATUS_NEXT[apt.status].map((nextStatus) => (
                          <button
                            key={nextStatus}
                            onClick={() => handleStatusUpdate(apt, nextStatus)}
                            disabled={updating === apt.id}
                            className={`rounded-full border px-3 py-1.5 text-[0.6875rem] font-medium transition-colors disabled:opacity-40 ${
                              nextStatus === 'cancelled' || nextStatus === 'no_show'
                                ? 'border-danger/30 text-danger-strong hover:bg-danger/10'
                                : 'border-hairline text-muted hover:border-ink hover:text-ink'
                            }`}
                          >
                            {updating === apt.id ? '...' : STATUS_LABELS[nextStatus]}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
