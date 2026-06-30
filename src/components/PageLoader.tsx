import Image from 'next/image';

export default function PageLoader({ size = 32 }: { size?: number }) {
  return (
    <Image
      src="/icon-mark.png"
      alt="Loading"
      width={size}
      height={size}
      className="kuxtoma-loader object-contain"
      style={{ width: size, height: size }}
      priority
    />
  );
}
