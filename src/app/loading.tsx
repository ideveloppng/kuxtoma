import Image from 'next/image';

export default function Loading() {
  return (
    <div className="fixed inset-0 bg-white flex items-center justify-center z-[200]">
      <div style={{ animation: 'pulse 1.4s cubic-bezier(0.4,0,0.6,1) infinite' }}>
        <Image src="/icon-mark.png" alt="Kuxtoma" width={56} height={56} className="object-contain" priority />
      </div>
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.35; }
        }
      `}</style>
    </div>
  );
}
