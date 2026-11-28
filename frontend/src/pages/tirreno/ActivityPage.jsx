import React, { useState, useMemo, useEffect } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Search, ListChecks, Filter } from 'lucide-react';
import useStore from '../../store/useStore';
import { PageShell, ActivityTable, FilterBox, Badge } from '../../shared/ui';

const formatRelativeTime = (timestamp, now) => {
  const diff = now - new Date(timestamp).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
};

const getEventTypeLabel = (type) => {
  if (!type) return 'Unknown';
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const generateChartData = (events, now) => {
  const hourlyBuckets = {};
  const twentyFourHoursAgo = now - 24 * 60 * 60 * 1000;

  for (let i = 0; i < 24; i++) {
    const hourStart = new Date(twentyFourHoursAgo + i * 60 * 60 * 1000);
    const timeKey = hourStart.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    hourlyBuckets[timeKey] = { time: timeKey, pageView: 0, login: 0, error: 0 };
  }

  events.forEach((event) => {
    const eventTime = new Date(event.timestamp).getTime();
    if (eventTime >= twentyFourHoursAgo) {
      const hourStart = new Date(eventTime);
      hourStart.setMinutes(0, 0, 0);
      const timeKey = hourStart.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      if (hourlyBuckets[timeKey]) {
        const type = event.type || '';
        if (type.includes('login') || type.includes('auth')) {
          hourlyBuckets[timeKey].login++;
        } else if (type.includes('error') || type.includes('beacon') || type.includes('malware')) {
          hourlyBuckets[timeKey].error++;
        } else {
          hourlyBuckets[timeKey].pageView++;
        }
      }
    }
  });

  return Object.values(hourlyBuckets).sort((a, b) => a.time.localeCompare(b.time));
};

const getDeterministicTrust = (event) => {
  const str = JSON.stringify(event);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 100;
};

const ActivityPage = () => {
  const events = useStore((state) => state.events);
  const timelineEvents = useStore((state) => state.timelineEvents);
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const combinedEvents = useMemo(() => [...events, ...timelineEvents].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()), [events, timelineEvents]);

  const chartData = useMemo(() => generateChartData(combinedEvents, now), [combinedEvents, now]);

  const activityRows = useMemo(() => combinedEvents.map((event) => ({
    trust: getDeterministicTrust(event),
    email: event.target_user || event.user || 'system',
    timestamp: formatRelativeTime(event.timestamp, now),
    event: getEventTypeLabel(event.type),
    ip: event.source_ip || 'N/A',
    ipType: event.source_ip ? (event.source_ip.includes('10.') || event.source_ip.includes('192.168.') ? 'Internal' : 'External') : 'Unknown',
    device: event.system || 'Unknown',
    country: 'US',
    severity: event.severity || 'low',
    rawTimestamp: event.timestamp,
  })), [combinedEvents, now]);

  const filteredRows = useMemo(() => {
    if (!query) return activityRows;
    const q = query.toLowerCase();
    return activityRows.filter((row) =>
      row.email?.toLowerCase().includes(q) ||
      row.ip?.toLowerCase().includes(q) ||
      row.event?.toLowerCase().includes(q) ||
      row.device?.toLowerCase().includes(q) ||
      row.country?.toLowerCase().includes(q)
    );
  }, [activityRows, query]);

  return (
    <PageShell
      icon={<ListChecks size={22} />}
      title="Activity Explorer"
      subtitle="Live event stream with search, filters, risk signals, and activity timeline."
    >
      <div className="glass-panel p-5">
        <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_auto_auto]">
          <div className="flex min-h-[44px] items-center gap-3 rounded-lg border border-panel-border bg-black/35 px-3 text-textMuted">
            <Search size={18} />
            <input
              className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none"
              placeholder="Search User ID, Last name, IP, ASN"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <FilterBox value={filteredRows.length} />
          <FilterBox value={new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })} />
        </div>

        <div className="h-[280px] rounded-lg border border-white/10 bg-[#120f1d] p-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="time" stroke="#8b949e" fontSize={12} />
              <YAxis stroke="#8b949e" fontSize={12} />
              <Tooltip contentStyle={{ background: '#0f1115', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
              <Area dataKey="pageView" stroke="#00ffcc" fill="#00ffcc22" strokeWidth={2} name="Page View" />
              <Area dataKey="login" stroke="#ffaa00" fill="#ffaa0022" strokeWidth={2} name="Login" />
              <Area dataKey="error" stroke="#ff4d7d" fill="#ff4d7d22" strokeWidth={2} name="Page Error" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 rounded-lg border border-white/10 bg-black/25">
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
          <ActivityTable rows={filteredRows} searchQuery={query} />
        </div>
      </div>
    </PageShell>
  );
};

export default ActivityPage;