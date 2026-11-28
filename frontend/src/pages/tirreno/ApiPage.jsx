import React, { useState } from 'react';
import { KeyRound, Terminal, Code2, Copy, Check, ShieldCheck, AlertTriangle } from 'lucide-react';
import useStore from '../../store/useStore';
import { PageShell, Badge, Button, CodeBlock, Input, MiniCard } from '../../shared/ui';

const ApiPage = () => {
  const addEvent = useStore((state) => state.addEvent);
  const [copied, setCopied] = useState(false);

  const addDemoApiEvent = () => {
    addEvent({
      id: crypto.randomUUID(),
      type: 'api_abuse',
      severity: 'high',
      timestamp: new Date().toISOString(),
      source_ip: '45.83.12.190',
      target_user: 'api-key-prod-07',
      system: 'API Gateway',
      description: 'SDK event received: unusual request burst and token reuse detected.',
    });
  };

  const copyToClipboard = async (text) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <PageShell icon={<KeyRound size={22} />} title="SDKs & API" subtitle="Send product events with full context and immediately score them inside the dashboard.">
      <div className="grid gap-5 xl:grid-cols-[1fr_0.9fr]">
        <div className="glass-panel p-5">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"><Code2 size={18} className="text-accent" /> Event Ingestion</h3>
          <CodeBlock
            code={`fetch('/api/events', {
  method: 'POST',
  headers: { 
    'Authorization': 'Bearer sk_demo',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    user_id: 'admin@sentinel.soc',
    event: 'login_failed',
    ip: '185.220.101.42',
    device: 'GNU/Linux',
    resource: '/login',
    metadata: {
      user_agent: 'Mozilla/5.0...',
      fingerprint: 'abc123...'
    }
  })
})`}
          />
          <div className="mt-4 flex gap-3">
            <Button onClick={addDemoApiEvent} leftIcon={<ShieldCheck size={14} />}>
              Simulate API Event
            </Button>
            <Button variant="secondary" onClick={() => copyToClipboard(`curl -X POST /api/events \
  -H "Authorization: Bearer sk_demo" \
  -H "Content-Type: application/json" \
  -d '{"user_id":"admin@sentinel.soc","event":"login_failed","ip":"185.220.101.42"}'`)} leftIcon={copied ? <Check size={14} className="text-accent" /> : <Copy size={14} />}>
              {copied ? 'Copied!' : 'Copy cURL'}
            </Button>
          </div>
        </div>

        <div className="glass-panel p-5">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"><Terminal size={18} className="text-warning" /> SDK Coverage</h3>
          <div className="grid gap-3">
            {[
              { name: 'NodeJS', version: '2.1.0', status: 'Ready', color: 'text-green-400' },
              { name: 'Python', version: '1.8.3', status: 'Ready', color: 'text-blue-400' },
              { name: 'PHP', version: '1.5.0', status: 'Ready', color: 'text-purple-400' },
              { name: 'WordPress', version: '1.2.1', status: 'Beta', color: 'text-warning' },
              { name: 'Go', version: '0.9.0', status: 'Alpha', color: 'text-textMuted' },
              { name: 'Ruby', version: '—', status: 'Planned', color: 'text-textMuted' },
            ].map((sdk) => (
              <div key={sdk.name} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] p-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-panel border border-white/10 flex items-center justify-center">
                    <Code2 size={16} className="text-accent" />
                  </div>
                  <div>
                    <span className="font-semibold text-white">{sdk.name}</span>
                    <span className="ml-2 text-xs text-textMuted">v{sdk.version}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={sdk.status === 'Ready' ? 'low' : sdk.status === 'Beta' ? 'medium' : sdk.status === 'Alpha' ? 'high' : 'medium'} size="xs" dot>{sdk.status}</Badge>
                  <Button variant="ghost" size="icon" className="text-textMuted hover:text-white">Docs</Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-5">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"><ShieldCheck size={18} className="text-accent" /> Quick Start</h3>
          <CodeBlock code={`# Install SDK
npm install @sentinelsoc/sdk

# Initialize
import { SentinelClient } from '@sentinelsoc/sdk';
const client = new SentinelClient({ apiKey: 'sk_live_...' });

# Track events
await client.track('login_failed', {
  user_id: 'user@company.com',
  ip: '192.168.1.1',
  device: 'Chrome on Windows'
});`}
          />
        </div>
      </div>
    </PageShell>
  );
};

export default ApiPage;