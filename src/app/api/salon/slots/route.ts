import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';

// Returns available time slots for a given store + service + date.
// Runs server-side to prevent double-booking race conditions.
//
// GET /api/salon/slots?storeId=xxx&serviceId=xxx&date=YYYY-MM-DD

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const storeId   = searchParams.get('storeId');
  const serviceId = searchParams.get('serviceId');
  const date      = searchParams.get('date'); // "YYYY-MM-DD"

  if (!storeId || !serviceId || !date) {
    return NextResponse.json({ error: 'storeId, serviceId, and date are required' }, { status: 400 });
  }

  // Validate date format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Invalid date format — use YYYY-MM-DD' }, { status: 400 });
  }

  try {
    const db = getAdminDb();

    // 1. Fetch salon config
    const [svcSnap, availSnap, blockedSnap, aptsSnap] = await Promise.all([
      db.doc(`stores/${storeId}/salonServices/${serviceId}`).get(),
      db.doc(`stores/${storeId}/salonConfig/availability`).get(),
      db.collection(`stores/${storeId}/blockedSlots`).where('date', '==', date).get(),
      db.collection(`stores/${storeId}/appointments`)
        .where('date', '==', date)
        .where('status', 'in', ['confirmed', 'in_progress'])
        .get(),
    ]);

    if (!svcSnap.exists || !availSnap.exists) {
      return NextResponse.json({ error: 'Service or availability not configured' }, { status: 404 });
    }

    const service  = svcSnap.data() as { durationMinutes: number };
    const avail    = availSnap.data() as Record<string, any>;

    // 2. Map date → day-of-week key
    const js = new Date(date + 'T12:00:00');
    const dayKey = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][js.getDay()];
    const dayConfig = avail[dayKey] as { open: boolean; from: string; to: string } | undefined;

    if (!dayConfig?.open) {
      return NextResponse.json({ slots: [] });
    }

    // 3. Check if full-day blocked
    const isFullDayBlocked = blockedSnap.docs.some((d) => !d.data().from);
    if (isFullDayBlocked) {
      return NextResponse.json({ slots: [] });
    }

    // 4. Build partial blocks: [{from, to}]
    const partialBlocks: { from: string; to: string }[] = blockedSnap.docs
      .filter((d) => d.data().from)
      .map((d) => ({ from: d.data().from, to: d.data().to }));

    // 5. Build booked ranges from existing appointments (including buffer)
    const bufferMinutes: number = avail.bufferMinutes ?? 0;
    const bookedRanges: { from: number; to: number }[] = aptsSnap.docs.map((d) => {
      const data = d.data();
      return {
        from: timeToMinutes(data.startTime),
        to:   timeToMinutes(data.endTime) + bufferMinutes,
      };
    });

    // 6. Generate candidate slots at interval
    const intervalMin: number = avail.slotIntervalMinutes ?? 30;
    const durationMin: number = service.durationMinutes;
    const openFrom = timeToMinutes(dayConfig.from);
    const openTo   = timeToMinutes(dayConfig.to);

    const slots: string[] = [];
    let cursor = openFrom;

    // Don't show slots in the past if date is today
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const nowMinutes = date === todayStr ? now.getHours() * 60 + now.getMinutes() : 0;

    while (cursor + durationMin <= openTo) {
      const slotStart = cursor;
      const slotEnd   = cursor + durationMin;

      // Skip slots in the past
      if (slotStart < nowMinutes) { cursor += intervalMin; continue; }

      // Check partial day blocks
      const blockedByPartial = partialBlocks.some(
        (b) => timeToMinutes(b.from) < slotEnd && timeToMinutes(b.to) > slotStart
      );
      if (blockedByPartial) { cursor += intervalMin; continue; }

      // Check existing appointments (with buffer)
      const overlapsBooked = bookedRanges.some(
        (r) => r.from < slotEnd && r.to > slotStart
      );
      if (!overlapsBooked) {
        slots.push(minutesToTime(slotStart));
      }

      cursor += intervalMin;
    }

    return NextResponse.json({ slots });
  } catch (err) {
    console.error('[/api/salon/slots]', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60).toString().padStart(2, '0');
  const m = (minutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}
