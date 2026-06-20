'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { PanInfo } from 'framer-motion';
import { StaggerGrid, StaggerItem } from './ScrollReveal';

const TESTIMONIALS = [
  {
    quote: 'I went from zero to accepting orders in the same afternoon I registered. The bank transfer flow is exactly what my customers needed.',
    name: 'Adaeze O.',
    role: 'Fashion Retailer, Lagos',
    initials: 'AO',
    from: '#F97316',
    to: '#FB923C',
  },
  {
    quote: 'Running three separate stores under one admin account is a game-changer. I finally have visibility across all my product lines.',
    name: 'Emeka T.',
    role: 'Electronics Distributor, Abuja',
    initials: 'ET',
    from: '#6366F1',
    to: '#818CF8',
  },
  {
    quote: 'My customers trust the receipts upload flow. No more chasing payments on WhatsApp — it is all in the dashboard now.',
    name: 'Fatima M.',
    role: 'Home Goods Vendor, Kano',
    initials: 'FM',
    from: '#10B981',
    to: '#34D399',
  },
];

function Card({ t }: { t: (typeof TESTIMONIALS)[0] }) {
  return (
    <div className="bg-white px-6 sm:px-8 py-8 flex flex-col h-full">
      <p className="text-[42px] font-bold tracking-tighter text-[#E5E5E5] leading-none mb-4">&ldquo;</p>
      <p className="text-sm text-[#0A0A0A] leading-relaxed flex-1 mb-8">{t.quote}</p>
      <div className="border-t border-[#E5E5E5] pt-5 flex items-center gap-3">
        <div
          className="w-9 h-9 flex items-center justify-center flex-shrink-0"
          style={{ background: `linear-gradient(135deg,${t.from},${t.to})` }}
        >
          <span className="text-[10px] font-bold text-white">{t.initials}</span>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{t.name}</p>
          <p className="text-[11px] text-[#737373] mt-0.5">{t.role}</p>
        </div>
      </div>
    </div>
  );
}

export default function Testimonials() {
  const [active, setActive] = useState(0);
  const total = TESTIMONIALS.length;

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -50 && active < total - 1) setActive((a) => a + 1);
    if (info.offset.x > 50 && active > 0)          setActive((a) => a - 1);
  }

  return (
    <>
      {/* Desktop: grid */}
      <StaggerGrid className="hidden md:grid md:grid-cols-3 gap-px bg-[#E5E5E5]">
        {TESTIMONIALS.map((t, i) => (
          <StaggerItem key={t.name} index={i}>
            <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
              <Card t={t} />
            </motion.div>
          </StaggerItem>
        ))}
      </StaggerGrid>

      {/* Mobile: swipable */}
      <div className="md:hidden border border-[#E5E5E5]">
        <div className="overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.3 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.15}
              onDragEnd={onDragEnd}
              className="cursor-grab active:cursor-grabbing select-none"
            >
              <Card t={TESTIMONIALS[active]} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="border-t border-[#E5E5E5] px-6 py-4 flex items-center justify-between bg-[#F5F5F5]">
          <button
            onClick={() => setActive((a) => Math.max(0, a - 1))}
            disabled={active === 0}
            className="w-8 h-8 border border-[#E5E5E5] flex items-center justify-center text-[#737373] disabled:opacity-30 hover:border-black hover:text-black transition-colors"
          >←</button>
          <div className="flex items-center gap-2">
            {TESTIMONIALS.map((_, i) => (
              <button
                key={i}
                onClick={() => setActive(i)}
                className={`w-1.5 h-1.5 transition-colors ${i === active ? 'bg-accent' : 'bg-[#CCCCCC]'}`}
              />
            ))}
          </div>
          <button
            onClick={() => setActive((a) => Math.min(total - 1, a + 1))}
            disabled={active === total - 1}
            className="w-8 h-8 border border-[#E5E5E5] flex items-center justify-center text-[#737373] disabled:opacity-30 hover:border-black hover:text-black transition-colors"
          >→</button>
        </div>
        <p className="text-[10px] text-[#AAAAAA] text-center py-2 uppercase tracking-widest border-t border-[#E5E5E5]">
          Swipe to navigate
        </p>
      </div>
    </>
  );
}
