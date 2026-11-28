import React, { useMemo } from 'react';
import { Server } from 'lucide-react';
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
  if (ip.startsWith('34.') || ip.startsWith('51.')) return 'United States';
  return 'Unknown';
};

const getIPType = (ip) => {
  if (!ip || ip === 'N/A') return 'Unknown';
  if (ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.')) return 'Internal';
  if (ip.startsWith('185.220.') || ip.startsWith('45.83.')) return 'Datacenter';
  if (ip.startsWith('203.0.113.')) return 'Proxy';
  if (ip.startsWith('198.51.100.')) return 'Cloud';
  return 'External';
};

const getRiskLevel = (count) => {
  if (count >= 50) return { label: 'Critical', variant: 'critical' };
  if (count >= 20) return { label: 'High', variant: 'high' };
  if (count >= 10) return { label: 'Medium', variant: 'medium' };
  return { label: 'Low', variant: 'low' };
};

const IpAddressesPage = () => {
  const alerts = useStore((state) => state.alerts);
  const quarantinedDevices = useStore((state) => state.quarantinedDevices);

  const ipStats = useMemo(() => {
    const stats = {};
    alerts.forEach((alert) => {
      const ip = alert.source;
      if (!ip) return;
      if (!stats[ip]) {
        stats[ip] = { count: 0, types: new Set(), resolved: false };
      }
      stats[ip].count++;
      if (alert.type) stats[ip].types.add(alert.type);
      if (alert.resolved) stats[ip].resolved = true;
    });
    return stats;
  }, [alerts]);

  const rows = useMemo(() => {
    const quarantinedSet = new Set(quarantinedDevices);
    return Object.entries(ipStats)
      .map(([ip, data]) => {
        const risk = getRiskLevel(data.count);
        const isQuarantined = quarantinedSet.has(ip);
        const status = isQuarantined ? 'Quarantined' : data.resolved ? 'Resolved' : 'Monitoring';
        const eventTypes = Array.from(data.types).join(', ') || '—';
        return [
          ip,
          mockGeoIP(ip),
          getIPType(ip),
          <Badge variant={risk.variant} size="xs" dot>{risk.label}</Badge>,
          eventTypes,
          <Badge variant={isQuarantined ? 'critical' : data.resolved ? 'low' : 'medium'} size="xs" dot>{status}</Badge>,
        ];
      })
      .sort((a, b) => b[4].length - a[4].length);
  }, [ipStats, quarantinedDevices]);

  return (
    <CollectionPage
      icon={<Server size={22} />}
      title="IP Addresses"
      subtitle="Source addresses, infrastructure classes, and block decisions (derived from alert data with mock GeoIP enrichment)."
      columns={['IP Address', 'Country', 'Type', 'Risk', 'Associated Events', 'Status']}
      rows={rows.length > 0 ? rows : [['No data', '—', '—', <Badge variant="low" size="xs" dot>Low</Badge>, '—', <Badge variant="medium" size="xs" dot>—</Badge>]]}
      searchPlaceholder="Search IP addresses"
    />
  );
};

export default IpAddressesPage;