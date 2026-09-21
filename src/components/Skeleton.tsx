/** Shimmering placeholder. Give it the same dimensions as the content it stands in for so nothing jumps. */
export default function Skeleton({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return <div aria-hidden="true" className={`skeleton ui-round rounded-ui ${className}`} style={style} />;
}

/** Skeleton rows for a table or list. Announces itself once to screen readers. */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="table-wrap ui-round" role="status" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="divide-y divide-hairline">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="h-9 w-9 flex-shrink-0" />
            <Skeleton className="h-4 flex-1 max-w-[16rem]" />
            <Skeleton className="hidden sm:block h-4 w-24" />
            <Skeleton className="h-4 w-16 ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
