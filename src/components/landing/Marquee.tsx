'use client';

import { motion, useReducedMotion } from 'framer-motion';

export default function Marquee({ items }: { items: string[] }) {
  const reduce = useReducedMotion();
  // With reduced motion the list is a still, wrapping row instead of a moving ticker.
  if (reduce) {
    return (
      <ul className="mx-auto flex max-w-[1280px] flex-wrap gap-x-10 gap-y-3 px-[var(--gutter)]">
        {items.map((item) => (
          <li key={item} className="text-[0.9375rem] text-muted">{item}</li>
        ))}
      </ul>
    );
  }
  return (
    <div className="overflow-hidden" aria-hidden="true">
      <motion.div
        animate={{ x: ['0%', '-50%'] }}
        transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
        className="flex w-max items-center gap-14 whitespace-nowrap"
      >
        {[...items, ...items].map((item, i) => (
          <span key={i} className="text-[0.9375rem] text-muted">{item}</span>
        ))}
      </motion.div>
    </div>
  );
}
