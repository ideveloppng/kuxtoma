'use client';

import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';

// ─── useFadeIn ────────────────────────────────────────────────────────────────

export function useFadeIn(margin = '-60px') {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { rootMargin: `${margin} 0px`, threshold: 0 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [margin]);

  return { ref, visible };
}

// ─── FadeUp ───────────────────────────────────────────────────────────────────

export function FadeUp({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const { ref, visible } = useFadeIn();
  return (
    <div
      ref={ref}
      className={className}
      style={{
        transitionProperty: 'opacity, transform',
        transitionDuration: '0.65s',
        transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)',
        transitionDelay: `${delay}s`,
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(28px)',
      }}
    >
      {children}
    </div>
  );
}

// ─── StaggerGrid / StaggerItem ────────────────────────────────────────────────

const StaggerCtx = createContext<{ visible: boolean }>({ visible: false });

export function StaggerGrid({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { ref, visible } = useFadeIn('-40px');
  return (
    <StaggerCtx.Provider value={{ visible }}>
      <div ref={ref} className={className}>
        {children}
      </div>
    </StaggerCtx.Provider>
  );
}

export function StaggerItem({ children, index = 0 }: { children: ReactNode; index?: number }) {
  const { visible } = useContext(StaggerCtx);
  return (
    <div
      style={{
        transitionProperty: 'opacity, transform',
        transitionDuration: '0.55s',
        transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)',
        transitionDelay: `${index * 0.07}s`,
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(20px)',
      }}
    >
      {children}
    </div>
  );
}
