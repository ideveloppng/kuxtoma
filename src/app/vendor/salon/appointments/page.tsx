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
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Salon</p>
        <h2 className="text-2xl font-bold tracking-tighter text-ink">Appointments</h2>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase tracking-widest text-muted">Date</label>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="border border-hairline px-3 py-2 text-sm bg-page focus:outline-none focus:border-ink"
          />
        </div>
        <button
          onClick={() => setFilterDate(today)}
          className="text-[10px] font-bold uppercase tracking-widest border border-hairline px-3 py-2 text-muted hover:border-ink hover:text-ink transition-colors self-end"
        >
          Today
        </button>
        <button
          onClick={() => setFilterDate('')}
          className="text-[10px] font-bold uppercase tracking-widest border border-hairline px-3 py-2 text-muted hover:border-ink hover:text-ink transition-colors self-end"
        >
          All Dates
        </button>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase tracking-widest text-muted">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as AppointmentStatus | 'all')}
            className="border border-hairline px-3 py-2 text-sm bg-page focus:outline-none focus:border-ink"
          >
            <option value="all">All Statuses</option>
            {(Object.keys(STATUS_LABELS) as AppointmentStatus[]).map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
        </div>
      </div>

      {sortedDates.length === 0 ? (
        <div className="border border-dashed border-hairline px-6 py-10 text-center">
          <p className="text-sm font-bold text-ink mb-1">No appointments</p>
          <p className="text-xs text-muted">Appointments booked through your storefront will appear here.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {sortedDates.map((date) => (
            <div key={date}>
              <div className="flex items-center gap-3 mb-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink">{formatDate(date)}</p>
                {date === today && <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest bg-ink text-page">Today</span>}
              </div>
              <div className="space-y-2">
                {grouped[date].sort((a, b) => a.startTime.localeCompare(b.startTime)).map((apt) => (
                  <div key={apt.id} className="border border-hairline bg-page px-4 py-4 flex items-start gap-4">
                    <div className="flex-shrink-0 text-center min-w-[52px]">
                      <p className="text-lg font-bold text-ink leading-none">{apt.startTime}</p>
                      <p className="text-[10px] text-muted">{apt.endTime}</p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="text-sm font-bold text-ink">{apt.serviceName}</p>
                        <span className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest ${STATUS_COLORS[apt.status]}`}>
                          {STATUS_LABELS[apt.status]}
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        {apt.customerName}
                        <span className="mx-1.5">·</span>
                        ₦{apt.servicePrice.toLocaleString()}
                        <span className="mx-1.5">·</span>
                        {apt.serviceDurationMinutes} min
                        {apt.depositPaid && <span className="ml-1.5 text-success-strong font-bold">· Deposit paid</span>}
                      </p>
                      {apt.customerNote && <p className="text-xs text-muted italic mt-0.5">&ldquo;{apt.customerNote}&rdquo;</p>}
                      <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                        <a href={`mailto:${apt.customerEmail}`} className="text-[10px] font-bold text-muted hover:text-ink">{apt.customerEmail}</a>
                        {apt.customerPhone && <a href={`tel:${apt.customerPhone}`} className="text-[10px] text-muted hover:text-ink">{apt.customerPhone}</a>}
                      </div>
                    </div>
                    {STATUS_NEXT[apt.status].length > 0 && (
                      <div className="flex flex-col gap-1.5 flex-shrink-0">
                        {STATUS_NEXT[apt.status].map((nextStatus) => (
                          <button
                            key={nextStatus}
                            onClick={() => handleStatusUpdate(apt, nextStatus)}
                            disabled={updating === apt.id}
                            className={`px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-widest border transition-colors disabled:opacity-40 ${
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
