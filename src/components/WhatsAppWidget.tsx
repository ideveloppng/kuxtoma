'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { getPlatformPaymentConfig } from '../lib/firestore';
import { toWhatsAppNumber } from '../lib/whatsapp';

const WA_ICON = (
  <svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

interface WhatsAppWidgetProps {
  phone?: string;
  name?: string;
  tagline?: string;
  greeting?: string;
  defaultMessage?: string;
  /** Lift the bubble above a fixed mobile bottom tab bar (<lg breakpoint only). */
  liftForMobileTabBar?: boolean;
}

export default function WhatsAppWidget({
  phone: phoneProp,
  name           = 'Kuxtoma Support',
  tagline        = 'Typically replies in minutes',
  greeting       = "👋 Hi there! Have a question about Kuxtoma or need help with your store? We're happy to help.",
  defaultMessage = '',
  liftForMobileTabBar = false,
}: WhatsAppWidgetProps) {
  const [phone,   setPhone]   = useState<string | null>(phoneProp ?? null);
  const [open,    setOpen]    = useState(false);
  const [message, setMessage] = useState(defaultMessage);

  // Position state — null means "use default CSS bottom-right"
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const dragging   = useRef(false);
  const didMove    = useRef(false);
  const startPt    = useRef({ mx: 0, my: 0, bx: 0, by: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (phoneProp) return;
    getPlatformPaymentConfig().then((c) => {
      if (c?.supportWhatsapp) setPhone(c.supportWhatsapp);
    });
  }, [phoneProp]);

  // ── Drag logic ────────────────────────────────────────────────────────────

  const onMove = useCallback((clientX: number, clientY: number) => {
    if (!dragging.current) return;
    const dx = clientX - startPt.current.mx;
    const dy = clientY - startPt.current.my;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) didMove.current = true;

    const bw = window.innerWidth;
    const bh = window.innerHeight;
    const el = containerRef.current;
    const w  = el?.offsetWidth  ?? 60;
    const h  = el?.offsetHeight ?? 60;

    const newX = Math.min(Math.max(startPt.current.bx + dx, 0), bw - w);
    const newY = Math.min(Math.max(startPt.current.by + dy, 0), bh - h);
    setPos({ x: newX, y: newY });
  }, []);

  const onEnd = useCallback(() => { dragging.current = false; }, []);

  useEffect(() => {
    const onMouseMove  = (e: MouseEvent)  => onMove(e.clientX, e.clientY);
    const onTouchMove  = (e: TouchEvent)  => onMove(e.touches[0].clientX, e.touches[0].clientY);
    window.addEventListener('mousemove',  onMouseMove);
    window.addEventListener('mouseup',    onEnd);
    window.addEventListener('touchmove',  onTouchMove, { passive: true });
    window.addEventListener('touchend',   onEnd);
    return () => {
      window.removeEventListener('mousemove',  onMouseMove);
      window.removeEventListener('mouseup',    onEnd);
      window.removeEventListener('touchmove',  onTouchMove);
      window.removeEventListener('touchend',   onEnd);
    };
  }, [onMove, onEnd]);

  function startDrag(clientX: number, clientY: number) {
    dragging.current = true;
    didMove.current  = false;
    const rect = containerRef.current?.getBoundingClientRect();
    startPt.current = {
      mx: clientX,
      my: clientY,
      bx: rect?.left ?? (window.innerWidth  - 80),
      by: rect?.top  ?? (window.innerHeight - 80),
    };
  }

  function handleBubbleClick() {
    if (didMove.current) return; // was a drag, not a tap
    setOpen((v) => !v);
  }

  // ─────────────────────────────────────────────────────────────────────────

  if (!phone) return null;

  function startChat() {
    const text = message.trim() || greeting;
    window.open(
      `https://wa.me/${toWhatsAppNumber(phone ?? '')}?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer'
    );
  }

  const posStyle: React.CSSProperties = pos
    ? { position: 'fixed', left: pos.x, top: pos.y, bottom: 'auto', right: 'auto' }
    : { position: 'fixed', right: '1.25rem' };

  const bottomClass = pos ? '' : liftForMobileTabBar ? 'bottom-[104px] lg:bottom-6' : 'bottom-6';

  return (
    <div
      ref={containerRef}
      style={{ ...posStyle, zIndex: 50 }}
      className={`flex flex-col items-end gap-3 select-none ${bottomClass}`}
    >
      {/* Chat panel */}
      {open && (
        <div className="w-[300px] sm:w-[320px] border border-[#E5E5E5] bg-white shadow-2xl overflow-hidden">
          <div className="bg-[#0A0A0A] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 border border-white/20 flex items-center justify-center flex-shrink-0 text-white p-1.5">
                {WA_ICON}
              </div>
              <div>
                <p className="text-[12px] font-bold text-white leading-tight">{name}</p>
                <p className="text-[10px] text-white/50">{tagline}</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="text-white/50 hover:text-white transition-colors p-1"
              aria-label="Close"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <div className="px-4 py-5 bg-[#F5F5F5]">
            <div className="bg-white border border-[#E5E5E5] px-3 py-2.5 max-w-[85%]">
              <p className="text-sm text-[#0A0A0A] leading-relaxed">{greeting}</p>
              <p className="text-[9px] text-[#AAAAAA] mt-1 text-right">{name}</p>
            </div>
          </div>

          <div className="px-3 py-3 border-t border-[#E5E5E5] space-y-2.5 bg-white">
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); startChat(); }
              }}
              placeholder="Type your message..."
              rows={2}
              className="w-full border border-[#E5E5E5] px-3 py-2 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black resize-none"
            />
            <button
              onClick={startChat}
              className="w-full bg-accent hover:bg-accent/80 text-white py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors flex items-center justify-center gap-2"
            >
              <span className="w-4 h-4 flex-shrink-0">{WA_ICON}</span>
              Chat on WhatsApp
            </button>
          </div>
        </div>
      )}

      {/* Floating bubble — drag to move, tap to open */}
      <button
        onMouseDown={(e) => startDrag(e.clientX, e.clientY)}
        onTouchStart={(e) => startDrag(e.touches[0].clientX, e.touches[0].clientY)}
        onClick={handleBubbleClick}
        aria-label={open ? 'Close chat' : 'Chat on WhatsApp'}
        className="w-14 h-14 bg-[#0A0A0A] hover:bg-black/80 text-white rounded-full shadow-lg hover:shadow-xl transition-all flex items-center justify-center cursor-grab active:cursor-grabbing"
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        ) : (
          <span className="w-7 h-7">{WA_ICON}</span>
        )}
      </button>
    </div>
  );
}
