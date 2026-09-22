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
  },
  {
    quote: 'Running three separate stores under one admin account is a game-changer. I finally have visibility across all my product lines.',
    name: 'Emeka T.',
    role: 'Electronics Distributor, Abuja',
    initials: 'ET',
  },
  {
    quote: 'My customers trust the receipts upload flow. No more chasing payments on WhatsApp. It is all in the dashboard now.',
    name: 'Fatima M.',
    role: 'Home Goods Vendor, Kano',
    initials: 'FM',
  },
];

function Card({ t }: { t: (typeof TESTIMONIALS)[0] }) {
  return (
    <figure className="flex h-full flex-col border-t border-ink py-8 md:pr-6">
      <blockquote className="mb-8 flex-1 text-[1.0625rem] leading-[1.6] tracking-[-0.005em] text-ink">&ldquo;{t.quote}&rdquo;</blockquote>
      <figcaption className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-accent/10 text-[0.8rem] font-medium text-accent-strong">{t.initials}</span>
        <span>
          <span className="block text-[0.9375rem] font-medium text-ink">{t.name}</span>
          <span className="block text-[0.875rem] text-muted">{t.role}</span>
        </span>
      </figcaption>
    </figure>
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
      {/* Tablet and up: three columns */}
      <StaggerGrid className="hidden gap-x-10 md:grid md:grid-cols-3">
        {TESTIMONIALS.map((t, i) => (
          <StaggerItem key={t.name} index={i}>
            <Card t={t} />
          </StaggerItem>
        ))}
      </StaggerGrid>

      {/* Phones: swipe or use the arrows */}
      <div className="md:hidden" role="group" aria-roledescription="carousel" aria-label="Testimonials">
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
              className="cursor-grab select-none active:cursor-grabbing"
              aria-live="polite"
            >
              <Card t={TESTIMONIALS[active]} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActive((a) => Math.max(0, a - 1))}
            disabled={active === 0}
            aria-label="Previous testimonial"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-field text-ink transition-colors hover:bg-soft disabled:opacity-30"
          >←</button>
          <div className="flex items-center gap-2" aria-hidden="true">
            {TESTIMONIALS.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? 'w-6 bg-ink' : 'w-1.5 bg-hairline'}`} />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setActive((a) => Math.min(total - 1, a + 1))}
            disabled={active === total - 1}
            aria-label="Next testimonial"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-field text-ink transition-colors hover:bg-soft disabled:opacity-30"
          >→</button>
        </div>
        <p className="mt-3 text-center text-[0.78rem] uppercase tracking-[0.14em] text-muted">Swipe to navigate</p>
      </div>
    </>
  );
}
