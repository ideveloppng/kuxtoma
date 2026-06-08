'use client';

import { motion } from 'framer-motion';

export default function Marquee({ items }: { items: string[] }) {
  return (
    <div className="overflow-hidden">
      <motion.div
        animate={{ x: ['0%', '-50%'] }}
        transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
        className="flex items-center gap-14 whitespace-nowrap w-max"
      >
        {[...items, ...items].map((item, i) => (
          <span key={i} className="text-[11px] font-bold uppercase tracking-widest text-[#AAAAAA]">
            {item}
          </span>
        ))}
      </motion.div>
    </div>
  );
}
