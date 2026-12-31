'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import { getFashionStyleById, getMeasurementTemplate } from '../../../../../lib/firestore';
import type { FashionStyle, MeasurementTemplate } from '../../../../../lib/types';
import Detail, { Missing } from '../../_templates/Detail';
import { money } from '../../_templates/parts';
import { styleItem, useTrade, Waiting } from '../../_templates/trade';

export default function StyleDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const styleId = params.styleId as string;
  const t = useTrade('fashion');
  const [style, setStyle] = useState<FashionStyle | null>();
  const [sheet, setSheet] = useState<MeasurementTemplate | null>(null);
  const storeId = t?.store.id;

  useEffect(() => {
    if (!storeId) return;
    getFashionStyleById(storeId, styleId).then(setStyle).catch(() => setStyle(null));
    getMeasurementTemplate(storeId).then(setSheet).catch(() => {});
  }, [storeId, styleId]);

  if (!t || style === undefined) return <Waiting />;
  if (!style) return <Missing text="Style not found" href={`/${slug}/styles`} label="Back to styles" />;
  const item = styleItem(style, slug);
  return (
    <Detail
      key={item.id} store={t.store} slug={slug} item={item} from back={[`/${slug}/styles`, 'All styles']} act="Order this style"
      facts={[
        ['Making time', item.time.replace('Ready in ', '')],
        ...(item.category ? [['Style', item.category] as [string, string]] : []),
        ['Fabric', 'Added to the price'],
        ...(sheet && sheet.depositPercent > 0 ? [['Deposit', `${sheet.depositPercent}% to start, the rest when it is ready`] as [string, string]] : []),
      ]}
      note="We look at your order, then contact you to agree the details."
      related={t.items.filter((i) => i.id !== item.id && i.category === item.category).slice(0, 4)}
    >
      {sheet && sheet.fabrics.length > 0 && (
        <section className="more"><h2>Fabrics</h2>
          <ul className="fabrics">{sheet.fabrics.map((f) => <li key={f.id}>{f.imageUrl && <span className="swatch"><Image src={f.imageUrl} alt="" fill className="object-cover" sizes="28px" /></span>}{f.name}{f.priceExtra > 0 && <span className="tnum">+{money(f.priceExtra)}</span>}</li>)}</ul>
        </section>
      )}
      {sheet && sheet.fields.length > 0 && (
        <section className="more"><h2>Measurements we need</h2><p>{sheet.fields.map((f) => `${f.label} (${f.unit}${f.required ? '' : ', optional'})`).join(', ')}</p></section>
      )}
    </Detail>
  );
}
