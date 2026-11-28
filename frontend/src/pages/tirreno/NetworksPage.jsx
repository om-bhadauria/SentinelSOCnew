import React, { useMemo } from 'react';
import { Wifi } from 'lucide-react';
import useStore from '../../store/useStore';
import { CollectionPage, Badge } from '../../shared/ui';

const mockASN = (ip) => {
  if (!ip) return { asn: 'AS0', name: 'Unknown', class: 'Unknown' };
  if (ip.startsWith('185.220.')) return { asn: 'AS44477', name: 'Stark Industries', class: 'Datacenter' };
  if (ip.startsWith('203.0.113.')) return { asn: 'AS13335', name: 'Cloudflare', class: 'Proxy' };
  if (ip.startsWith('198.51.100.')) return { asn: 'AS16509', name: 'Amazon AWS', class: 'Cloud' };
  if (ip.startsWith('193.34.')) return { asn: 'AS12345', name: 'OVH SAS', class: 'Datacenter' };
  if (ip.startsWith('65.49.')) return { asn: 'AS12346', name: 'Hetzner Online', class: 'Datacenter' };
  if (ip.startsWith('34.')) return { asn: 'AS15169', name: 'Google Cloud', class: 'Cloud' };
  if (ip.startsWith('51.81.')) return { asn: 'AS16276', name: 'OVH SAS', class: 'Datacenter' };
  if (ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.')) return { asn: 'AS0', name: 'Internal', class: 'Internal' };
  return { asn: 'AS0', name: 'Unknown', class: 'Unknown' };
};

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

const getRiskLevel = (count) => {
  if (count >= 50) return { label: 'Critical', variant: 'critical' };
  if (count >= 20) return { label: 'High', variant: 'high' };
  if (count >= 10) return { label: 'Medium', variant: 'medium' };
  return { label: 'Low', variant: 'low' };
};

const NetworksPage = () => {
  const alerts = useStore((state) => state.alerts);

  const networkStats = useMemo(() => {
    const stats = {};
    alerts.forEach((alert) => {
      const { asn, name, class: netClass } = mockASN(alert.source);
      const key = `${asn}-${name}`;
      if (!stats[key]) {
        stats[key] = { asn, name, class: netClass, events: 0, countries: new Set() };
      }
      stats[key].events++;
      if (alert.source) stats[key].countries.add(mockGeoIP(alert.source));
    });
    return stats;
  }, [alerts]);

  const rows = useMemo(() => {
    return Object.entries(networkStats)
      .map(([, data]) => {
        const risk = getRiskLevel(data.events);
        return [
          data.name,
          data.asn,
          data.class,
          <Badge variant={risk.variant} size="xs" dot>{risk.label}</Badge>,
          data.events,
          data.countries.size,
        ];
      })
      .sort((a, b) => b[4] - a[4]);
  }, [networkStats]);

  return (
    <CollectionPage
      icon={<Wifi size={22} />}
      title="Networks"
      subtitle="ASN, datacenter, proxy, and spam-list network intelligence with event correlation (based on alert source IPs with mock ASN/GeoIP enrichment)."
      columns={['Network', 'ASN', 'Class', 'Risk', 'Events', 'Countries']}
      rows={rows.length > 0 ? rows : [['No data', 'AS0', 'Unknown', <Badge variant="low" size="xs" dot>Low</Badge>, 0, 0]]}
      searchPlaceholder="Search networks by name, ASN, or class"
    />
  );
};

export default NetworksPage;