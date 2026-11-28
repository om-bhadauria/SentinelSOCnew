import React, { useMemo } from 'react';
import { Ban } from 'lucide-react';
import useStore from '../../store/useStore';
import { CollectionPage, Badge } from '../../shared/ui';

const BlacklistPage = () => {
  const quarantinedDevices = useStore((state) => state.quarantinedDevices);
  const alerts = useStore((state) => state.alerts);

  const rows = useMemo(() => {
    const deviceRows = quarantinedDevices.map((device) => [
      device,
      'Device',
      'Quarantined by analyst',
      <Badge variant="critical" size="xs" dot>Blocked</Badge>,
      new Date().toISOString().split('T')[0],
      'Until reviewed',
    ]);

    const alertSourceIPs = alerts
      .filter((a) => a.resolved && a.source)
      .reduce((acc, alert) => {
        if (!acc.has(alert.source)) {
          acc.set(alert.source, { count: 0, reasons: new Set() });
        }
        acc.get(alert.source).count++;
        acc.get(alert.source).reasons.add(alert.type || 'Unknown');
        return acc;
      }, new Map());

    const ipRows = Array.from(alertSourceIPs.entries()).map(([ip, data]) => [
      ip,
      ip.includes('.') ? 'IP' : 'Domain',
      Array.from(data.reasons).join(', ') || 'Resolved alert source',
      <Badge variant="high" size="xs" dot>Blocked</Badge>,
      new Date().toISOString().split('T')[0],
      data.count > 5 ? 'Permanent' : '30 days',
    ]);

    return [...deviceRows, ...ipRows];
  }, [quarantinedDevices, alerts]);

  return (
    <CollectionPage
      icon={<Ban size={22} />}
      title="Blacklist"
      subtitle="Blocked users, domains, IP ranges, and infrastructure indicators."
      columns={['Indicator', 'Type', 'Reason', 'Status', 'Added', 'Expires']}
      rows={rows.length > 0 ? rows : [
        ['No blocked indicators', '—', 'No quarantined devices or resolved alert sources', '—', '—', '—'],
      ]}
      searchPlaceholder="Search blacklist indicators"
    />
  );
};

export default BlacklistPage;