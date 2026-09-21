'use client';

import { motion } from 'framer-motion';

/**
 * Moving ticker for everyone, and a still wrapping list when the visitor prefers reduced motion.
 * The choice is made with CSS (motion-reduce:) so the server and client render identical markup.
 */
export default function Marquee({ items }: { items: string[] }) {
  return (
    <>
      <ul className="mx-auto hidden max-w-[1280px] flex-wrap gap-x-10 gap-y-3 px-[var(--gutter)] motion-reduce:flex">
        {items.map((item) => (
          <li key={item} className="text-[0.9375rem] text-muted">{item}</li>
        ))}
      </ul>
      <div className="overflow-hidden motion-reduce:hidden" aria-hidden="true">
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
    </>
  );
}
