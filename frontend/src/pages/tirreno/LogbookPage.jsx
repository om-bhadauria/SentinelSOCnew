import React, { useState } from 'react';
import { BookOpen, Filter, X, Bell, Check, Clock, Download, Trash2, Eye, Mail, MessageSquare } from 'lucide-react';
import useStore from '../../store/useStore';
import { PageShell, Badge, Button, Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableEmpty, Input, Dropdown } from '../../shared/ui';

const LogbookPage = () => {
  const notifications = useStore((state) => state.notifications);
  const markNotificationRead = useStore((state) => state.markNotificationRead);
  const clearNotifications = useStore((state) => state.clearNotifications);

  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const filteredNotifications = notifications.filter((n) => {
    const matchesFilter = filter === 'all' || (filter === 'unread' && !n.read) || (filter === 'read' && n.read) || n.type === filter;
    const matchesSearch = n.message.toLowerCase().includes(search.toLowerCase()) || n.type.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const exportLogbook = () => {
    const csv = [
      ['Time', 'Message', 'Type', 'Read'],
      ...filteredNotifications.map((n) => [new Date(n.timestamp).toLocaleString(), n.message, n.type, n.read ? 'Yes' : 'No']),
    ].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `logbook_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <PageShell icon={<BookOpen size={22} />} title="Logbook" subtitle="Analyst notes, notifications, and system decisions.">
      <div className="glass-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/10 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex min-h-[42px] max-w-xl flex-1 items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-3 text-textMuted">
            <Filter size={16} />
            <Input
              placeholder="Search logbook..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Dropdown
              placeholder="Filter"
              value={filter}
              items={[
                { value: 'all', label: 'All' },
                { value: 'unread', label: 'Unread' },
                { value: 'read', label: 'Read' },
                { value: 'critical', label: 'Critical' },
                { value: 'high', label: 'High' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Low' },
              ]}
              onChange={setFilter}
              searchable={false}
            />
            <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={exportLogbook} disabled={notifications.length === 0}>Export</Button>
            <Button variant="ghost" size="sm" leftIcon={<Check size={14} />} onClick={() => {}} disabled={unreadCount === 0}>Mark All Read</Button>
            <Button variant="ghost" size="sm" leftIcon={<Trash2 size={14} />} onClick={() => { if (window.confirm('Clear all notifications?')) clearNotifications(); }} disabled={notifications.length === 0} className="text-danger hover:text-red-400">Clear All</Button>
          </div>
        </div>

        <div className="flex items-center gap-4 px-4 py-2 border-b border-white/10 text-xs text-textMuted">
          <span className="flex items-center gap-1"><Bell size={12} /> {notifications.length} total</span>
          <span className="flex items-center gap-1 text-warning"><Bell size={12} className="text-warning" /> {unreadCount} unread</span>
        </div>

        <div className="overflow-x-auto">
          <Table density="comfortable" striped>
            <TableHeader>
              <TableRow>
                <TableHead align="left" className="w-10">#</TableHead>
                <TableHead align="left">Time</TableHead>
                <TableHead align="left">Message</TableHead>
                <TableHead align="left" className="w-28">Type</TableHead>
                <TableHead align="center" className="w-16">Read</TableHead>
                <TableHead align="right" className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredNotifications.length === 0 ? (
                <TableEmpty message="No notifications match current filters" icon={<Bell size={32} className="text-textMuted" />} />
              ) : (
                filteredNotifications.map((item, idx) => (
                  <TableRow key={item.id}>
                    <TableCell align="left" className="text-textMuted font-mono">{filteredNotifications.length - idx}</TableCell>
                    <TableCell align="left" className="text-xs text-textMuted font-mono">{new Date(item.timestamp).toLocaleString()}</TableCell>
                    <TableCell align="left" className="text-sm text-white truncate max-w-[400px]">{item.message}</TableCell>
                    <TableCell align="left">
                      <Badge variant={item.type} size="xs" dot className="capitalize">{item.type}</Badge>
                    </TableCell>
                    <TableCell align="center">
                      {item.read ? (
                        <Badge variant="low" size="xs" dot>Read</Badge>
                      ) : (
                        <Badge variant="medium" size="xs" dot>Unread</Badge>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <div className="flex items-center justify-end gap-1">
                        {!item.read && (
                          <Button variant="ghost" size="icon" onClick={() => markNotificationRead(item.id)} leftIcon={<Check size={12} />} aria-label="Mark as read" className="text-accent hover:text-white" />
                        )}
                        <Button variant="ghost" size="icon" leftIcon={<Eye size={12} />} aria-label="View details" className="text-textMuted hover:text-white" />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </PageShell>
  );
};

export default LogbookPage;