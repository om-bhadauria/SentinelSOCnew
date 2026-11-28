import React, { useMemo } from 'react';
import { Globe, TrendingUp } from 'lucide-react';
import useStore from '../../store/useStore';
import { CollectionPage, Badge } from '../../shared/ui';

const mockGeoIP = (ip) => {
  if (!ip) return 'Unknown';
  if (ip.startsWith('185.220.') || ip.startsWith('45.83.')) return 'Russia';
  if (ip.startsWith('203.0.113.')) return 'Singapore';
  if (ip.startsWith('198.51.100.')) return 'Brazil';
  if (ip.startsWith('193.34.') || ip.startsWith('65.49.')) return 'Poland';
  if (ip.startsWith('185.220.101.')) return 'Russia';
  if (ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.')) return 'Internal';
  if (ip.startsWith('34.') || ip.startsWith('51.') || ip.startsWith('35.')) return 'United States';
  if (ip.startsWith('198.51.100.')) return 'Brazil';
  return 'Unknown';
};

const getRiskLevel = (count) => {
  if (count >= 50) return { label: 'Critical', variant: 'critical' };
  if (count >= 20) return { label: 'High', variant: 'high' };
  if (count >= 10) return { label: 'Medium', variant: 'medium' };
  return { label: 'Low', variant: 'low' };
};

const CountriesPage = () => {
  const alerts = useStore((state) => state.alerts);

  const countryStats = useMemo(() => {
    const stats = {};
    alerts.forEach((alert) => {
      const country = mockGeoIP(alert.source);
      if (!stats[country]) {
        stats[country] = { events: 0, signals: new Set(), types: new Set() };
      }
      stats[country].events++;
      if (alert.type) stats[country].types.add(alert.type);
      if (alert.tactic) stats[country].signals.add(alert.tactic);
    });
    return stats;
  }, [alerts]);

  const rows = useMemo(() => {
    return Object.entries(countryStats)
      .map(([country, data]) => {
        const risk = getRiskLevel(data.events);
        const dominantSignal = Array.from(data.signals)[0] || Array.from(data.types)[0] || 'Mixed';
        const trend = data.events > 20 ? '+15%' : data.events > 10 ? '+5%' : '+2%';
        const trendDir = data.events > 10 ? 'up' : 'neutral';
        return [
          country,
          data.events,
          <Badge variant={risk.variant} size="xs" dot>{risk.label}</Badge>,
          dominantSignal,
          <span className={trendDir === 'up' ? 'text-success' : 'text-textMuted'}>{trend}</span>,
        ];
      })
      .sort((a, b) => b[1] - a[1]);
  }, [countryStats]);

  return (
    <CollectionPage
      icon={<Globe size={22} />}
      title="Countries"
      subtitle="Geographic concentration of suspicious activity and threat trends (based on alert source IPs with mock GeoIP enrichment)."
      columns={['Country', 'Events', 'Risk', 'Dominant Signal', 'Trend']}
      rows={rows.length > 0 ? rows : [['No data', 0, <Badge variant="low" size="xs" dot>Low</Badge>, '—', '—']]}
      searchPlaceholder="Search countries"
    />
  );
};

export default CountriesPage;