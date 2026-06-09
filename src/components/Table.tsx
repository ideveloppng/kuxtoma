import { ReactNode } from 'react';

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
  const headPad = size === 'relaxed'
    ? 'px-2 py-3 sm:px-4 sm:py-4'
    : 'px-2 py-3 sm:px-4 sm:py-4';

  return (
    <div className="border border-[#E5E5E5] bg-white overflow-x-auto -mx-4 sm:mx-0">
      <table className="w-full">
        <thead>
          <tr className="border-b border-[#E5E5E5]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`${headPad} text-left text-[8px] sm:text-[9px] font-bold uppercase tracking-widest text-[#737373] whitespace-nowrap ${col.width ?? ''} ${col.hideOnMobile ? 'hidden sm:table-cell' : ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5E5E5]">
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-sm text-[#737373]">
                Loading...
              </td>
            </tr>
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-sm text-[#737373]">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, i) => (
              <tr key={i} className="hover:bg-[#F5F5F5] transition-colors duration-100">
                {columns.map((col) => (
                  <td key={col.key} className={`${cellPad} text-xs sm:text-sm text-[#0A0A0A] ${col.hideOnMobile ? 'hidden sm:table-cell' : ''}`}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
