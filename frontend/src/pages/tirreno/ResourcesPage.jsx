import React from 'react';
import { Database } from 'lucide-react';
import useStore from '../../store/useStore';
import { CollectionPage, Badge } from '../../shared/ui';

const getSignalFromType = (type) => {
  if (!type) return 'Unknown';
  if (type.includes('credential') || type.includes('stuffing')) return 'Credential stuffing';
  if (type.includes('phishing')) return 'Phishing';
  if (type.includes('anomalous') || type.includes('impossible')) return 'Impossible travel';
  if (type.includes('malware') || type.includes('callback') || type.includes('beacon')) return 'Malware callback';
  if (type.includes('ransomware')) return 'Ransomware';
  if (type.includes('ddos')) return 'DDoS';
  if (type.includes('api') || type.includes('abuse')) return 'API abuse';
  if (type.includes('scan')) return 'Scanning';
  if (type.includes('enumeration')) return 'Enumeration';
  if (type.includes('probing')) return 'Privilege probing';
  if (type.includes('replay')) return 'Replay attack';
  if (type.includes('fatigue') || type.includes('mfa')) return 'MFA fatigue';
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const getProtectionForSignal = (signal) => {
  if (signal.includes('Credential') || signal.includes('stuffing')) return 'Adaptive MFA + Rate limit';
  if (signal.includes('Phishing')) return 'Email security + Link analysis';
  if (signal.includes('Impossible') || signal.includes('travel')) return 'Geo-velocity check + MFA';
  if (signal.includes('Malware') || signal.includes('callback')) return 'EDR + Network isolation';
  if (signal.includes('Ransomware')) return 'Backup + Network segmentation';
  if (signal.includes('DDoS')) return 'Rate limit + WAF';
  if (signal.includes('API') || signal.includes('abuse')) return 'Rate limit + Token validation';
  if (signal.includes('Scanning') || signal.includes('Enumeration')) return 'WAF + RBAC';
  if (signal.includes('Probing')) return 'Blocklist + MFA';
  if (signal.includes('Replay')) return 'Nonce + Timestamp validation';
  if (signal.includes('MFA') || signal.includes('fatigue')) return 'Step-up auth + Push verification';
  return 'Standard protections';
};

const getSignalBadge = (signal) => {
  if (!signal) return <Badge variant="medium" size="xs">Unknown</Badge>;
  if (signal.includes('Credential') || signal.includes('Card') || signal.includes('Privilege')) return <Badge variant="critical" size="xs">{signal}</Badge>;
  if (signal.includes('Phishing') || signal.includes('Malware') || signal.includes('Ransomware') || signal.includes('DDoS')) return <Badge variant="high" size="xs">{signal}</Badge>;
  if (signal.includes('Scraping') || signal.includes('Enumeration') || signal.includes('Probing') || signal.includes('Replay')) return <Badge variant="high" size="xs">{signal}</Badge>;
  if (signal.includes('MFA') || signal.includes('fatigue') || signal.includes('Replay')) return <Badge variant="high" size="xs">{signal}</Badge>;
  return <Badge variant="medium" size="xs">{signal}</Badge>;
};

const ResourcesPage = () => {
  const alerts = useStore((state) => state.alerts);

  const resourceStats = React.useMemo(() => {
    const stats = {};
    alerts.forEach((alert) => {
      const resource = alert.system || 'Unknown';
      if (!stats[resource]) {
        stats[resource] = { requests: 0, signals: new Set(), types: new Set() };
      }
      stats[resource].requests++;
      if (alert.type) stats[resource].types.add(alert.type);
      if (alert.tactic) stats[resource].signals.add(alert.tactic);
    });
    return stats;
  }, [alerts]);

  const rows = React.useMemo(() => {
    return Object.entries(resourceStats)
      .map(([resource, data]) => {
        const signal = Array.from(data.signals)[0] || Array.from(data.types)[0] || 'Mixed';
        const displaySignal = getSignalFromType(signal);
        const protection = getProtectionForSignal(displaySignal);
        return [
          resource,
          data.requests,
          getSignalBadge(displaySignal),
          protection,
          <Badge variant="low" size="xs" dot>Active</Badge>,
        ];
      })
      .sort((a, b) => b[1] - a[1]);
  }, [resourceStats]);

  return (
    <CollectionPage
      icon={<Database size={22} />}
      title="Resources"
      subtitle="Protected resources, abuse signals, and protection mechanisms (derived from alert data)."
      columns={['Resource', 'Events', 'Abuse Signal', 'Protection', 'Status']}
      rows={rows.length > 0 ? rows : [['No data', 0, <Badge variant="medium" size="xs">—</Badge>, '—', <Badge variant="medium" size="xs" dot>—</Badge>]]}
      searchPlaceholder="Search resources by path or signal"
    />
  );
};

export default ResourcesPage;