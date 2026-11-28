import React from 'react';
import { Database, Plus, RefreshCw, Settings } from 'lucide-react';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../shared/ui/Table';
import { Loader2 } from 'lucide-react';

const formatRelativeTime = (timestamp) => {
  if (!timestamp) return '—';
  const diff = Date.now() - new Date(timestamp).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
};

const SourcesPanel = ({ 
  sources, 
  sourcesLoading, 
  onRefreshFeed, 
  onConfigureSource
}) => {
  if (sourcesLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <Loader2 size={32} className="animate-spin text-accent" />
      </div>
    );
  }

  if (!sources || sources.length === 0) return null;

  return (
    <div className="overflow-x-auto">
      <Table density="comfortable">
        <TableHeader>
          <TableRow>
            <TableHead align="left">Source</TableHead>
            <TableHead align="left" className="w-24">Type</TableHead>
            <TableHead align="left" className="w-24">Status</TableHead>
            <TableHead align="left" className="w-28">Indicators</TableHead>
            <TableHead align="left" className="w-36">Last Update</TableHead>
            <TableHead align="right" className="w-40">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sources.map((source) => (
            <TableRow key={source.id}>
              <TableCell align="left">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${source.status === 'active' ? 'bg-accent' : source.status === 'degraded' ? 'bg-warning' : source.status === 'error' ? 'bg-danger' : 'bg-textMuted'}`} />
                  <div>
                    <p className="font-medium text-white">{source.display_name || source.name}</p>
                    <p className="text-xs text-textMuted truncate max-w-[200px]">{source.url || 'No URL configured'}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell align="left">
                <span className="text-xs font-mono text-textMuted capitalize">{source.type}</span>
              </TableCell>
              <TableCell align="left">
                <Badge 
                  variant={source.status === 'active' ? 'low' : source.status === 'degraded' ? 'medium' : source.status === 'error' ? 'critical' : 'medium'} 
                  size="xs" 
                  dot
                >
                  {source.status}
                </Badge>
              </TableCell>
              <TableCell align="left">
                <span className="font-mono text-sm text-white">{source.indicator_count || 0}</span>
              </TableCell>
              <TableCell align="left">
                <span className="text-xs text-textMuted font-mono">{source.last_successful_update ? formatRelativeTime(source.last_successful_update) : 'Never'}</span>
              </TableCell>
              <TableCell align="right">
                <div className="flex items-center justify-end gap-1">
                  <Button 
                    variant="ghost" 
                    size="xs" 
                    leftIcon={<RefreshCw size={12} />} 
                    onClick={() => onRefreshFeed(source.name)} 
                    disabled={sourcesLoading}
                  >
                    Refresh
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => onConfigureSource(source)} 
                    aria-label="Configure source"
                  >
                    <Settings size={12} />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default SourcesPanel;