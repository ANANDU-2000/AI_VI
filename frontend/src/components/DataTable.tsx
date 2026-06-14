import type { ReactNode } from 'react';
import { colors } from '../styles/theme';

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  width?: string | number;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  selectedKey?: string | number | null;
  emptyMessage?: string;
}

export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  selectedKey,
  emptyMessage = 'No data',
}: DataTableProps<T>) {
  return (
    <div className="data-table-wrap" style={{ overflow: 'auto', flex: 1, minHeight: 0 }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr style={{ position: 'sticky', top: 0, background: colors.bg, zIndex: 1 }}>
            {columns.map((col) => (
              <th
                key={col.key}
                style={{
                  textAlign: 'left',
                  padding: '8px 12px',
                  color: colors.textMuted,
                  fontWeight: 600,
                  fontSize: 10,
                  borderBottom: `1px solid ${colors.border}`,
                  width: col.width,
                  whiteSpace: 'nowrap',
                }}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} style={{ padding: 24, textAlign: 'center', color: colors.textMuted }}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => {
              const key = rowKey(row);
              const selected = selectedKey === key;
              return (
                <tr
                  key={key}
                  onClick={() => onRowClick?.(row)}
                  style={{
                    cursor: onRowClick ? 'pointer' : 'default',
                    background: selected ? colors.panel : i % 2 === 0 ? colors.card : colors.bg,
                    borderBottom: `1px solid #F1F5F9`,
                  }}
                >
                  {columns.map((col) => (
                    <td key={col.key} style={{ padding: '8px 12px', verticalAlign: 'middle' }}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
