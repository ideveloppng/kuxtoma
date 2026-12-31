'use client';
import Button from '../../../../components/Button';
import Stats from '../../../../components/dash/Stats';
import ListBar, { matches } from '../../../../components/dash/ListBar';
import { IconCalendar, IconCheck, IconClock, IconWallet } from '../../../../components/vendor/icons';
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

/** What the button that moves an appointment on says. */
const ACTIONS: Record<AppointmentStatus, string> = {
  confirmed:   'Confirm',
  in_progress: 'Start',
  completed:   'Finish',
  cancelled:   'Cancel',
  no_show:     'No show',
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
  const [query, setQuery] = useState('');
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
    return matches(query, a.customerName, a.serviceName, a.customerEmail, a.customerPhone);
  });

  // Group by date
  const grouped = filtered.reduce<Record<string, Appointment[]>>((acc, a) => {
    acc[a.date] = acc[a.date] ? [...acc[a.date], a] : [a];
    return acc;
  }, {});

  const ahead = appointments.filter((a) => a.date >= today && a.status === 'confirmed');
  const count = (status: AppointmentStatus) => appointments.filter((a) => a.status === status).length;
  const sortedDates = Object.keys(grouped).sort();

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-4 w-full">
      <h1 className="kd-title">Appointments</h1>

      <Stats
        items={[
          { label: 'Today', value: appointments.filter((a) => a.date === today && a.status !== 'cancelled').length, sub: 'Booked for today', icon: <IconCalendar size={19} />, tone: 'violet' },
          { label: 'Coming up', value: ahead.length, sub: 'Confirmed, not started', icon: <IconClock size={19} />, tone: 'blue' },
          { label: 'Finished', value: count('completed'), sub: count('no_show') ? `${count('no_show')} did not come` : 'So far', icon: <IconCheck size={19} />, tone: 'green' },
          { label: 'Worth', value: `₦${ahead.reduce((sum, a) => sum + a.servicePrice, 0).toLocaleString()}`, sub: 'From what is coming up', icon: <IconWallet size={19} />, tone: 'amber' },
        ]}
      />

      <ListBar
        label="Appointment status"
        tabs={[
          { id: 'all' as AppointmentStatus | 'all', label: 'All', count: appointments.length },
          ...(Object.keys(STATUS_LABELS) as AppointmentStatus[]).map((s) => ({ id: s, label: STATUS_LABELS[s], count: count(s) })),
        ]}
        value={statusFilter}
        onPick={setStatusFilter}
        query={query}
        onQuery={setQuery}
        placeholder="Find an appointment"
      />
      <div className="kd-when">
        <input type="date" aria-label="Show one date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
        <button type="button" aria-pressed={filterDate === today} onClick={() => setFilterDate(filterDate === today ? '' : today)}>Today</button>
        {filterDate && <button type="button" onClick={() => setFilterDate('')}>All dates</button>}
      </div>

      {sortedDates.length === 0 ? (
        <div className="rounded-ui border border-dashed border-hairline px-6 py-10 text-center">
          <p className="mb-1 text-sm font-medium text-ink">No appointments</p>
          <p className="text-xs text-muted">Appointments booked through your storefront will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedDates.map((date) => (
            <section key={date} className="kd-card">
              <div className="kd-card-head">
                <h2>{formatDate(date)}</h2>
                <span className="text-muted">{date === today ? 'Today' : `${grouped[date].length} booked`}</span>
              </div>
              <ul className="kd-visits">
                {[...grouped[date]].sort((a, b) => a.startTime.localeCompare(b.startTime)).map((apt) => (
                  <li key={apt.id}>
                    <p className="kd-time"><b>{apt.startTime}</b>{apt.endTime}</p>
                    <div>
                      <h3>{apt.serviceName} <span className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium ${STATUS_COLORS[apt.status]}`}>{STATUS_LABELS[apt.status]}</span></h3>
                      <p>{apt.customerName}, {apt.serviceDurationMinutes} min</p>
                      {apt.customerNote && <p>&ldquo;{apt.customerNote}&rdquo;</p>}
                      <p>
                        <a href={`mailto:${apt.customerEmail}`} className="link-draw">Email</a>
                        {apt.customerPhone && <a href={`tel:${apt.customerPhone}`} className="link-draw">{apt.customerPhone}</a>}
                      </p>
                    </div>
                    <p className="kd-visit-sum"><b>₦{apt.servicePrice.toLocaleString()}</b>{apt.depositPaid ? 'Deposit paid' : 'Not paid yet'}</p>
                    {STATUS_NEXT[apt.status].length > 0 && (
                      <div className="kd-actions">
                        {STATUS_NEXT[apt.status].map((next, i) => (
                          <Button
                            key={next}
                            size="sm"
                            variant={i === 0 ? 'primary' : 'secondary'}
                            disabled={updating === apt.id}
                            onClick={() => handleStatusUpdate(apt, next)}
                          >
                            {ACTIONS[next]}
                          </Button>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
