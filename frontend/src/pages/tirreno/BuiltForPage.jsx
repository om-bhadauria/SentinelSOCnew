import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, ShieldCheck, Server, ShoppingCart, Database, Zap, KeyRound, Globe, ArrowUpRight } from 'lucide-react';
import { PageShell, Badge, Button, MiniCard } from '../../shared/ui';

const useCases = [
  {
    title: 'Self-hosted and legacy apps',
    description: 'Embed audit trails and account protection without rebuilding the product.',
    icon: <Server size={20} />,
    tags: ['On-premise', 'Legacy', 'Zero-code'],
    route: '/deployment',
  },
  {
    title: 'SaaS and digital platforms',
    description: 'Prevent cross-tenant leakage, privilege escalation, and data exfiltration.',
    icon: <Database size={20} />,
    tags: ['Multi-tenant', 'RBAC', 'Compliance'],
    route: '/settings',
  },
  {
    title: 'E-commerce and marketplaces',
    description: 'Detect payment fraud, fake reviews, promo abuse, and carding attacks.',
    icon: <ShoppingCart size={20} />,
    tags: ['Payments', 'Fraud', 'Chargebacks'],
    route: '/scanner',
  },
  {
    title: 'Mission critical applications',
    description: 'Protect sensitive workflows and air-gapped style deployments.',
    icon: <ShieldCheck size={20} />,
    tags: ['High-security', 'Air-gapped', 'FIPS'],
    route: '/deployment',
  },
  {
    title: 'ICS and command systems',
    description: 'Monitor malicious commands and unauthorized access to operational systems.',
    icon: <Zap size={20} />,
    tags: ['OT/ICS', 'SCADA', 'PLC'],
    route: '/rules',
  },
  {
    title: 'Non-human identities',
    description: 'Track API keys, service accounts, bots, and machine identity compromise.',
    icon: <KeyRound size={20} />,
    tags: ['API Keys', 'Service Accounts', 'Automation'],
    route: '/api',
  },
  {
    title: 'API-first applications',
    description: 'Protect against scraping, bypassed rate limits, and unauthorized access.',
    icon: <Globe size={20} />,
    tags: ['REST', 'GraphQL', 'gRPC'],
    route: '/api',
  },
];

const BuiltForPage = () => {
  const navigate = useNavigate();

  return (
    <PageShell icon={<Box size={22} />} title="Built For" subtitle="Application security use cases inspired by Tirreno's product-focused threat model.">
      <div className="grid gap-4 lg:grid-cols-2">
        {useCases.map((useCase) => (
          <div key={useCase.title} className="glass-panel p-5 hover:bg-white/5 transition-colors">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0">
                {useCase.icon}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold text-white">{useCase.title}</h3>
                <p className="mt-2 text-sm leading-6 text-textMuted">{useCase.description}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {useCase.tags.map((tag) => (
                    <Badge key={tag} variant="medium" size="xs" dot>{tag}</Badge>
                  ))}
                </div>
              </div>
              <Button variant="ghost" size="sm" leftIcon={<ArrowUpRight size={14} />} onClick={() => navigate(useCase.route)}>Explore</Button>
            </div>
          </div>
        ))}
      </div>
    </PageShell>
  );
};

export default BuiltForPage;