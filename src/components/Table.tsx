import { ReactNode } from 'react';
import { TableSkeleton } from './Skeleton';
import EmptyState from './EmptyState';

interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  width?: string;
  hideOnMobile?: boolean;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  emptyMessage?: string;
  loading?: boolean;
  size?: 'default' | 'relaxed';
}

export default function Table<T>({ columns, data, emptyMessage = 'No records found.', loading, size = 'default' }: TableProps<T>) {
  const cellPad = size === 'relaxed'
    ? 'px-2 py-4 sm:px-4 sm:py-5'
    : 'px-2 py-3 sm:px-4 sm:py-4';
  const headPad = 'px-2 py-3 sm:px-4 sm:py-4';

  if (loading) return <TableSkeleton rows={5} />;
  if (data.length === 0) {
    return (
      <div className="table-wrap ui-round">
        <EmptyState title={emptyMessage} />
      </div>
    );
  }

  return (
    <div className="table-wrap ui-round">
      {/* Below 640px each row stacks and every cell is labelled by its column header (see .table-stack). */}
      <table className="table-stack w-full">
        <thead>
          <tr className="border-b border-hairline">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`${headPad} text-left text-[0.72rem] font-medium uppercase tracking-[0.12em] text-muted whitespace-nowrap ${col.width ?? ''} ${col.hideOnMobile ? 'hidden sm:table-cell' : ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} className="table-row border-b border-hairline last:border-b-0">
              {columns.map((col, ci) => (
                <td
                  key={col.key}
                  data-label={col.header || undefined}
                  className={`${cellPad} tnum text-sm text-ink ${col.hideOnMobile ? 'hidden sm:table-cell' : ''}`}
                >
                  {ci === 0 ? <div className="table-cell-lead">{col.render(row)}</div> : col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
