type CardProps = {
  children: React.ReactNode;
  className?: string;
  dark?: boolean;
  /** Rounded corners (mobile design language). Pass false for desktop, which keeps the original square-cornered look. */
  rounded?: boolean;
};

export default function Card({ children, className = '', dark = false, rounded = true }: CardProps) {
  return (
    <div
      className={`border ${rounded ? 'rounded-2xl' : ''} ${
        dark ? 'bg-panel-dark border-white/10' : 'bg-white border-hairline'
      } ${className}`}
    >
      {children}
    </div>
  );
}
