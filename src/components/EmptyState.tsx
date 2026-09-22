import { ReactNode } from 'react';

/** One calm sentence and, when there is something to do, one clear action. */
export default function EmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="mx-auto max-w-sm text-sm text-muted">{title}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

/** A failed load: one calm sentence and a retry. */
export function ErrorState({ message = 'Something went wrong while loading this.', onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="px-6 py-14 text-center">
      <p className="mx-auto max-w-sm text-sm text-ink">{message}</p>
      {onRetry && (
        <div className="mt-5 flex justify-center">
          <button type="button" onClick={onRetry} className="btn ui-round btn-secondary btn-md">
            <span className="btn-label">Try again</span>
          </button>
        </div>
      )}
    </div>
  );
}
