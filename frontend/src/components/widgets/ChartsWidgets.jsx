import React, { useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { Activity, ShieldAlert } from 'lucide-react';

const COLORS = ['#ff4d4d', '#ffaa00', '#00ffcc', '#8b949e'];

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-darkBg/90 border border-panel-border p-3 rounded-lg shadow-lg backdrop-blur-md">
        <p className="font-mono text-xs text-textMuted mb-2">{label}</p>
        <div className="space-y-1">
          {payload.map((p, idx) => (
            <p key={idx} className="text-sm font-semibold flex items-center justify-between gap-4">
              <span style={{ color: p.color }}>{p.name}:</span>
              <span className="text-white">{p.value}</span>
            </p>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

export const ActivityChart = ({ events = [], incidentTrends = [] }) => {
  const chartData = useMemo(() => {
    // If we have incident trends from API, use those
    if (incidentTrends && incidentTrends.length > 0) {
      return incidentTrends.map(t => ({
        time: t.label,
        attempts: t.total,
        blocked: t.critical + t.high,
        medium: t.medium,
        low: t.low
      }));
    }
    
    // Fallback to events from store
    if (!events || events.length === 0) {
      return Array.from({length: 7}).map((_, i) => ({ time: `T-${6-i}`, attempts: 0, blocked: 0 }));
    }
    
    const buckets = Array.from({length: 7}).map((_, i) => {
      return {
        time: `T-${6-i}`,
        attempts: 0,
        blocked: 0
      };
    });

    events.slice(0, 42).forEach((event, index) => {
      const bucketIndex = Math.max(0, 6 - Math.floor(index / 6));
      buckets[bucketIndex].attempts += event.severity === 'critical' ? 4 : event.severity === 'high' ? 3 : 2;
      if (['ip_blocked', 'credential_stuffing', 'phishing_attempt'].includes(event.type)) {
        buckets[bucketIndex].blocked += event.severity === 'critical' ? 2 : 1;
      }
    });

    return buckets;
  }, [events, incidentTrends]);

  return (
    <div className="glass-panel p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <h2 className="text-lg font-semibold tracking-wide flex items-center gap-2">
          <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
          Attack Attempts Over Time
        </h2>
      </div>
      <div className="flex-1 w-full min-h-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorAttempts" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ff4d4d" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#ff4d4d" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorBlocked" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00ffcc" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#00ffcc" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="time" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value}`} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="attempts" stroke="#ff4d4d" fillOpacity={1} fill="url(#colorAttempts)" name="Total Attempts" strokeWidth={2} />
            <Area type="monotone" dataKey="blocked" stroke="#00ffcc" fillOpacity={1} fill="url(#colorBlocked)" name="Blocked" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const SeverityChart = ({ alerts = [], severityDist = {} }) => {
  const severityData = useMemo(() => {
    // Use API severity distribution if available
    if (Object.keys(severityDist).length > 0) {
      return [
        { name: 'Critical', value: severityDist.critical || 0 },
        { name: 'High', value: severityDist.high || 0 },
        { name: 'Medium', value: severityDist.medium || 0 },
        { name: 'Low', value: severityDist.low || 0 }
      ];
    }
    
    // Fallback to alerts from store
    const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    alerts.forEach(a => {
      const cat = a.severity.charAt(0).toUpperCase() + a.severity.slice(1);
      if (counts[cat] !== undefined) counts[cat]++;
    });
    return [
      { name: 'Critical', value: counts.Critical },
      { name: 'High', value: counts.High },
      { name: 'Medium', value: counts.Medium },
      { name: 'Low', value: counts.Low }
    ];
  }, [alerts, severityDist]);

  return (
     <div className="glass-panel p-5 flex flex-col h-full">
       <div className="flex items-center justify-between mb-4 flex-shrink-0">
         <h2 className="text-lg font-semibold tracking-wide flex items-center gap-2">
           <svg className="w-5 h-5 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c.867 0 1.582-.655 1.582-1.457l-1.293-8.945A2 2 0 0013.24 2H10.758a2 2 0 00-1.957 1.485l-1.293 8.945A2 2 0 0010.76 22H14.302a2 2 0 001.958-1.485l1.293-8.945z" />
           </svg>
           Incident Severity Distribution
         </h2>
       </div>
       <div className="flex-1 w-full min-h-[200px]">
         <ResponsiveContainer width="100%" height="100%">
           <BarChart data={severityData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }} layout="vertical">
             <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
             <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
             <YAxis dataKey="name" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={70} />
             <Tooltip content={<CustomTooltip />} cursor={{fill: 'rgba(255,255,255,0.05)'}} />
             <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20}>
                {severityData.map((entry, index) => (
                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
               ))}
             </Bar>
           </BarChart>
         </ResponsiveContainer>
       </div>
     </div>
   );
 };

