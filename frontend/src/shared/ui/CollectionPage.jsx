import React, { useState, useMemo } from 'react';
import { cn } from '../utils/cn';
import { Search, ChevronUp, ChevronDown } from 'lucide-react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableEmpty,
} from './Table';
import { Badge } from './Badge';
import { Input } from './Input';

const CollectionPage = ({
  icon,
  title,
  subtitle,
  columns,
  rows,
  searchPlaceholder,
  sortable = true,
  defaultSortKey,
  defaultSortDirection = 'desc',
  onRowClick,
  emptyMessage = 'No records found.',
  emptyIcon,
  className,
}) => {
  const [query, setQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({
    key: defaultSortKey,
    direction: defaultSortDirection,
  });

  const filteredRows = useMemo(() => {
    let result = rows.filter((row) =>
      row.join(' ').toLowerCase().includes(query.toLowerCase())
    );

    if (sortConfig.key && sortable) {
      const colIndex = columns.indexOf(sortConfig.key);
      if (colIndex >= 0) {
        result = [...result].sort((a, b) => {
          const aVal = a[colIndex];
          const bVal = b[colIndex];
          if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
          if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
          return 0;
        });
      }
    }

    return result;
  }, [rows, query, sortConfig, columns, sortable]);

  const handleSort = (key) => {
    if (!sortable) return;
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const handleRowClick = (row, index) => {
    if (onRowClick) {
      onRowClick(row, index);
    }
  };

  return (
    <PageShell icon={icon} title={title} subtitle={subtitle} className={className}>
      <div className="glass-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/10 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex min-h-[42px] max-w-xl flex-1 items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-3 text-textMuted">
            <Search size={16} />
            <Input
              placeholder={searchPlaceholder || `Search ${title.toLowerCase()}`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <span className="rounded-md border border-accent/30 bg-accent/10 px-3 py-2 text-xs font-bold text-accent">
            {filteredRows.length} records
          </span>
        </div>
        <div className="overflow-x-auto">
          <Table density="comfortable" striped>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead
                    key={column}
                    align="left"
                    sortable={sortable}
                    sortDirection={sortConfig.key === column ? sortConfig.direction : null}
                    onSort={() => handleSort(column)}
                  >
                    {column}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRows.map((row, rowIndex) => (
                <TableRow
                  key={`${row[0]}-${rowIndex}`}
                  clickable={!!onRowClick}
                  onClick={() => handleRowClick(row, rowIndex)}
                >
                  {row.map((cell, cellIndex) => (
                    <TableCell
                      key={`${cell}-${cellIndex}`}
                      align="left"
                      className={`${cellIndex === 0 ? 'font-mono text-white' : 'text-gray-300'}`}
                    >
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              {filteredRows.length === 0 && (
                <TableEmpty message={emptyMessage} icon={emptyIcon} />
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </PageShell>
  );
};

const PageShell = ({ icon, title, subtitle, children, actions, className }) => (
  <div className={cn('flex flex-col gap-5 pb-20', className)}>
    <div className="flex items-start gap-3 border-l-2 border-accent pl-4">
      <div className="mt-1 text-accent">{icon}</div>
      <div>
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        <p className="mt-1 text-sm text-textMuted">{subtitle}</p>
      </div>
      {actions && <div className="ml-auto flex items-center">{actions}</div>}
    </div>
    {children}
  </div>
);

CollectionPage.displayName = 'CollectionPage';

export { CollectionPage };