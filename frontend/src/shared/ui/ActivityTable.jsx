import React from 'react';
import { cn } from '../utils/cn';
import { Search } from 'lucide-react';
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

const ActivityTable = ({
  rows,
  searchQuery,
  columns = ['Trust score & email', 'Timestamp', 'Event type', 'IP', 'IP type', 'Device'],
  className,
}) => {
  const filteredRows = rows.filter((row) =>
    row.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    row.ip?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    row.event?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    row.device?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    row.country?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className={cn('glass-panel overflow-hidden', className)}>
      <div className="border-b border-white/10 p-3">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold text-white">Activities <span className="text-textMuted">{filteredRows.length}</span></h3>
          <div className="hidden min-h-[38px] items-center gap-2 rounded-md border border-white/10 bg-black/35 px-3 text-sm text-textMuted md:flex">
            <Search size={15} />
            User ID, Timestamp, IP, HTTP Code
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {['D04 Rare browser device', 'B17 Single country', 'desktop', 'bot', 'smartphone'].map((chip) => (
            <span key={chip} className="rounded border border-white/10 bg-white/[0.06] px-2 py-1 text-xs text-gray-300">{chip}</span>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <Table density="comfortable">
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column} align="left" className="p-4">{column}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((row) => (
              <TableRow key={`${row.email}-${row.ip}`}>
                <TableCell align="left" className="p-3">
                  <span className={cn(
                    'mr-2 rounded px-1.5 py-0.5 text-xs font-bold',
                    row.trust < 30 ? 'bg-danger text-white' :
                    row.trust > 80 ? 'bg-accent text-darkBg' :
                    'bg-warning text-darkBg'
                  )}>{row.trust}</span>
                  <span className="font-mono text-white">{row.email}</span>
                </TableCell>
                <TableCell align="left" className="p-3 text-textMuted">{row.timestamp}</TableCell>
                <TableCell align="left" className="p-3 text-gray-300">{row.event}</TableCell>
                <TableCell align="left" className="p-3 font-mono text-gray-300">{row.country} {row.ip}</TableCell>
                <TableCell align="left" className="p-3">
                  <span className="rounded border border-warning/30 bg-warning/10 px-2 py-1 text-xs text-warning">{row.ipType}</span>
                </TableCell>
                <TableCell align="left" className="p-3 text-gray-300">{row.device}</TableCell>
              </TableRow>
            ))}
            {filteredRows.length === 0 && (
              <TableEmpty message="No matching activities found." />
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

ActivityTable.displayName = 'ActivityTable';

export { ActivityTable };