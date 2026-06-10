'use client';

interface StarRatingProps {
  rating: number;
  count?: number;
  size?: 'sm' | 'md';
  interactive?: boolean;
  hovered?: number;
  onHover?: (n: number) => void;
  onLeave?: () => void;
  onRate?: (n: number) => void;
}

export default function StarRating({
  rating,
  count,
  size = 'sm',
  interactive = false,
  hovered,
  onHover,
  onLeave,
  onRate,
}: StarRatingProps) {
  const px = size === 'md' ? 18 : 14;
  const display = hovered ?? rating;

  return (
    <div className="flex items-center gap-1">
      <div className="flex items-center gap-0.5" onMouseLeave={onLeave}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = display >= star;
          const half   = !filled && display >= star - 0.5;
          return (
            <button
              key={star}
              type="button"
              disabled={!interactive}
              onClick={() => onRate?.(star)}
              onMouseEnter={() => onHover?.(star)}
              className={interactive ? 'cursor-pointer focus:outline-none' : 'cursor-default'}
              aria-label={interactive ? `Rate ${star} star${star !== 1 ? 's' : ''}` : undefined}
            >
              <svg width={px} height={px} viewBox="0 0 24 24">
                {half ? (
                  <>
                    <defs>
                      <linearGradient id={`half-${star}`}>
                        <stop offset="50%" stopColor="#F59E0B" />
                        <stop offset="50%" stopColor="none" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <polygon
                      points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
                      fill={`url(#half-${star})`}
                      stroke="#F59E0B"
                      strokeWidth="1.5"
                    />
                  </>
                ) : (
                  <polygon
                    points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
                    fill={filled ? '#F59E0B' : 'none'}
                    stroke={filled ? '#F59E0B' : '#D1D5DB'}
                    strokeWidth="1.5"
                  />
                )}
              </svg>
            </button>
          );
        })}
      </div>
      {count !== undefined && (
        <span className="text-[11px] text-[#737373] ml-1">
          {rating > 0 ? rating.toFixed(1) : ''} {count > 0 ? `(${count})` : '(No reviews)'}
        </span>
      )}
    </div>
  );
}
