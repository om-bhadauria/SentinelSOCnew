import React, { useState, useMemo } from 'react';
import { PackageCheck, ShieldCheck, Filter, ChevronDown, Tag, ToggleLeft, ToggleRight, Search } from 'lucide-react';
import useStore from '../../store/useStore';
import { PageShell, Badge, Button, MiniCard, Input } from '../../shared/ui';

const presetRules = [
  { name: 'Account takeover', description: 'Detect credential theft and suspicious login behavior.', category: 'Identity', risk: 94, enabled: true },
  { name: 'Credential stuffing', description: 'Detect password spray and reused credential attacks.', category: 'Authentication', risk: 91, enabled: true },
  { name: 'Content spam', description: 'Catch abusive submissions and bot-created content.', category: 'Product abuse', risk: 76, enabled: true },
  { name: 'Account registration', description: 'Score risky signups and disposable identities.', category: 'Fraud', risk: 72, enabled: true },
  { name: 'Fraud prevention', description: 'Flag payment, promo, and marketplace abuse.', category: 'Commerce', risk: 88, enabled: true },
  { name: 'Insider threat', description: 'Monitor privilege escalation and sensitive field access.', category: 'Workforce', risk: 85, enabled: false },
  { name: 'Bot detection', description: 'Separate automated behavior from normal users.', category: 'Automation', risk: 79, enabled: true },
  { name: 'Dormant account', description: 'Catch sudden activity from long-idle accounts.', category: 'Identity', risk: 68, enabled: true },
  { name: 'Multi-accounting', description: 'Cluster linked accounts and shared devices.', category: 'Fraud', risk: 73, enabled: true },
  { name: 'Promo abuse', description: 'Detect coupon farming and policy bypasses.', category: 'Commerce', risk: 77, enabled: true },
  { name: 'API protection', description: 'Detect scraping, token abuse, and rate-limit bypass.', category: 'API', risk: 82, enabled: true },
  { name: 'High-risk regions', description: 'Weight events by geography and network context.', category: 'Geo risk', risk: 71, enabled: false },
];

const categories = ['All', 'Identity', 'Authentication', 'Product abuse', 'Fraud', 'Commerce', 'Workforce', 'Automation', 'API', 'Geo risk'];

const PresetRulesPage = () => {
  const ruleStats = useStore((state) => state.ruleStats);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');

  const mergedRules = useMemo(() => {
    const statMap = new Map(ruleStats.map((r) => [r.name, r]));
    return presetRules.map((rule) => {
      const stat = statMap.get(rule.name);
      return {
        ...rule,
        hits: stat?.hits ?? 0,
        enabled: stat?.enabled ?? rule.enabled,
        risk: stat?.risk ?? rule.risk,
      };
    });
  }, [ruleStats]);

  const filteredRules = useMemo(() => {
    return mergedRules.filter((rule) => {
      const matchesFilter = filter === 'All' || rule.category === filter;
      const matchesSearch = rule.name.toLowerCase().includes(search.toLowerCase()) || rule.description.toLowerCase().includes(search.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [mergedRules, filter, search]);

  const getRiskBadge = (risk) => {
    if (risk >= 90) return <Badge variant="critical" size="xs" dot>{risk}</Badge>;
    if (risk >= 75) return <Badge variant="high" size="xs" dot>{risk}</Badge>;
    if (risk >= 60) return <Badge variant="medium" size="xs" dot>{risk}</Badge>;
    return <Badge variant="low" size="xs" dot>{risk}</Badge>;
  };

  return (
    <PageShell icon={<PackageCheck size={22} />} title="Preset Rules" subtitle="Ready-made detections for account takeover, fraud, bots, insider threat, and API abuse.">
      <div className="flex flex-col gap-5">
        <div className="glass-panel p-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-4">
            <div className="flex-1 min-w-0 relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
              <Input
                placeholder="Search rules by name or description..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search size={16} />}
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <Button
                  key={cat}
                  variant={filter === cat ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setFilter(cat)}
                  className="text-xs"
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-textMuted">
            <span>{filteredRules.length} of {mergedRules.length} rules</span>
            <span className="flex items-center gap-1">
              <ToggleRight size={12} className="text-accent" /> {mergedRules.filter((r) => r.enabled).length} enabled
            </span>
            <span className="flex items-center gap-1">
              <ToggleLeft size={12} className="text-textMuted" /> {mergedRules.filter((r) => !r.enabled).length} disabled
            </span>
          </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredRules.map((rule) => (
            <div key={rule.name} className="glass-panel p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="font-semibold text-white">{rule.name}</h3>
                <span className="rounded border border-accent/25 bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">{rule.category}</span>
              </div>
              <p className="text-sm leading-6 text-textMuted mb-3">{rule.description}</p>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  {getRiskBadge(rule.risk)}
                  <span className="text-xs text-textMuted">Risk Score</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={rule.enabled ? 'low' : 'medium'} size="xs" dot>{rule.enabled ? 'Enabled' : 'Disabled'}</Badge>
                </div>
              </div>
              <div className="mt-4 h-2 rounded-full bg-gray-800">
                <div className="h-2 rounded-full bg-accent transition-all duration-500" style={{ width: `${rule.risk}%` }}></div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button variant="ghost" size="xs" leftIcon={<ShieldCheck size={12} />} className="text-accent" onClick={() => {}}>Enable</Button>
                <Button variant="ghost" size="xs" leftIcon={<Edit size={12} />} className="text-textMuted" onClick={() => {}}>Configure</Button>
                <Button variant="ghost" size="xs" leftIcon={<Copy size={12} />} className="text-textMuted" onClick={() => {}}>Duplicate</Button>
              </div>
            </div>
          ))}
        </div>
      </div>
      </div>
    </PageShell>
  );
};

export default PresetRulesPage;