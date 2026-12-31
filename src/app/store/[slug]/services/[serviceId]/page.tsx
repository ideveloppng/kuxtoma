'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { getSalonServiceById } from '../../../../../lib/firestore';
import type { SalonService } from '../../../../../lib/types';
import Detail, { Missing } from '../../_templates/Detail';
import { serviceItem, useTrade, Waiting } from '../../_templates/trade';

export default function ServiceDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const serviceId = params.serviceId as string;
  const t = useTrade('salon');
  const [service, setService] = useState<SalonService | null>();
  const storeId = t?.store.id;

  useEffect(() => {
    if (storeId) getSalonServiceById(storeId, serviceId).then(setService).catch(() => setService(null));
  }, [storeId, serviceId]);

  if (!t || service === undefined) return <Waiting />;
  if (!service) return <Missing text="Service not found" href={`/${slug}/services`} label="Back to services" />;
  const item = serviceItem(service, slug);
  const open = t.hours.filter((h) => h.text !== 'Closed');
  return (
    <Detail
      key={item.id} store={t.store} slug={slug} item={item} back={[`/${slug}/services`, 'All services']} act="Book an appointment"
      facts={[
        ['Time needed', item.time],
        ...(item.category ? [['Kind', item.category] as [string, string]] : []),
        ...(open.length ? [['Open', open.map((h) => <span key={h.days} className="block">{h.days}, {h.text}</span>)] as [string, React.ReactNode]] : []),
        ...(t.deposit ? [['Deposit', `${t.deposit}% when you book, the rest at the salon`] as [string, string]] : []),
      ]}
      related={t.items.filter((i) => i.id !== item.id && i.category === item.category).slice(0, 4)}
    />
  );
}
