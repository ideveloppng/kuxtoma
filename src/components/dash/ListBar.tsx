import { IconSearch } from '../vendor/icons';

interface ListBarProps<T extends string> {
  /** What the filters choose between, for screen readers. */
  label: string;
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onPick: (id: T) => void;
  query?: string;
  onQuery?: (query: string) => void;
  placeholder?: string;
}

/** Filters on the left and a search box on the right, above a list. */
export default function ListBar<T extends string>({ label, tabs, value, onPick, query, onQuery, placeholder }: ListBarProps<T>) {
  return (
    <div className="kd-filters">
      {tabs.length > 0 && (
        <div role="tablist" aria-label={label} className="ui-round inline-flex w-fit gap-1 rounded-full bg-soft p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={value === t.id}
              onClick={() => onPick(t.id)}
              className={`rounded-full px-4 py-1.5 text-[0.75rem] font-medium transition-colors ${value === t.id ? 'bg-ink text-page' : 'text-muted hover:text-ink'}`}
            >
              {t.label.charAt(0).toUpperCase() + t.label.slice(1)}{t.count !== undefined && ` (${t.count})`}
            </button>
          ))}
        </div>
      )}
      {onQuery && (
        <div className="kd-find">
          <IconSearch size={18} />
          <input type="search" aria-label={placeholder} placeholder={placeholder} value={query} onChange={(e) => onQuery(e.target.value)} />
        </div>
      )}
    </div>
  );
}

/** Whether any of the words shown on a row contain what was typed. */
export function matches(query: string, ...words: (string | undefined | null)[]) {
  const q = query.trim().toLowerCase();
  return !q || words.some((w) => w?.toLowerCase().includes(q));
}
