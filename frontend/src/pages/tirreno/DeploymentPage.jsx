import React from 'react';
import { HardDrive, CheckCircle, AlertTriangle, Terminal, Server, Database, Globe, KeyRound, Copy, Check } from 'lucide-react';
import { PageShell, Badge, Button, CodeBlock, MiniCard, Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../shared/ui';

const DeploymentPage = () => (
  <PageShell icon={<HardDrive size={22} />} title="Deployment & Requirements" subtitle="A local, presentation-friendly version of the README installation and runtime checklist.">
    <div className="grid gap-5 xl:grid-cols-2">
      <Card variant="outlined">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><HardDrive size={20} className="text-accent" /> Requirements</CardTitle>
          <CardDescription>System requirements and dependencies for running SentinelSOC</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ['Frontend', 'React 19 + Vite 5', <CheckCircle className="text-accent" />],
              ['Backend', 'Node.js 20+ (Express)', <CheckCircle className="text-accent" />],
              ['Database', 'PostgreSQL 15+ / MongoDB 6+', <CheckCircle className="text-accent" />],
              ['Cache/Queue', 'Redis 7+ (BullMQ)', <CheckCircle className="text-accent" />],
              ['Google Maps', 'Optional API Key', <AlertTriangle className="text-warning" />],
              ['AI Services', 'Python 3.11+ (Flask)', <CheckCircle className="text-accent" />],
              ['Storage Model', 'Event timeline + Audit trail', <CheckCircle className="text-accent" />],
              ['Deployment', 'Docker-ready (multi-stage)', <CheckCircle className="text-accent" />],
              ['Reverse Proxy', 'Nginx (included)', <CheckCircle className="text-accent" />],
              ['SSL/TLS', 'Let\'s Encrypt or custom', <AlertTriangle className="text-warning" />],
              ['Monitoring', 'Prometheus + Grafana ready', <CheckCircle className="text-accent" />],
              ['Logs', 'Winston structured logging', <CheckCircle className="text-accent" />],
            ].map(([label, value]) => (
              <MiniCard key={label} label={label} value={value} />
            ))}
          </div>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Terminal size={20} className="text-warning" /> Quickstart</CardTitle>
          <CardDescription>Get running in under 5 minutes</CardDescription>
        </CardHeader>
        <CardContent>
          <CodeBlock code={`# 1. Clone and install
git clone https://github.com/your-org/sentinelsoc.git
cd sentinelsoc

# 2. Install dependencies
cd frontend && npm install
cd ../backend && npm install

# 3. Configure environment
cp .env.example .env
# Edit .env with your settings (see Environment Variables below)

# 4. Start databases
docker-compose up -d postgres mongodb redis

# 5. Run migrations
cd backend && npm run migrate

# 6. Start development servers
# Terminal 1: Backend
cd backend && npm run dev

# 7. Terminal 2: Frontend
cd frontend && npm run dev

# 8. Open http://localhost:5173
# Demo login: admin@sentinel.soc / [password set via DEMO_ADMIN_PASS on backend]`} />
        </CardContent>
      </Card>

      <Card variant="outlined" className="xl:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Server size={20} className="text-accent" /> Docker Production Deploy</CardTitle>
          <CardDescription>One-command production deployment with Docker Compose</CardDescription>
        </CardHeader>
        <CardContent>
          <CodeBlock code={`# Production deployment
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# Services started:
# - frontend (nginx + React build)
# - backend (Node.js Express)
# - postgres (Primary DB)
# - mongodb (Analytics/Incidents)
# - redis (Cache + BullMQ queue)
# - nginx (Reverse proxy + SSL)

# Health checks
curl http://localhost/health
curl http://localhost:4000/health

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend`} />
        </CardContent>
      </Card>

      <Card variant="outlined" className="xl:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Database size={20} className="text-warning" /> Database Schema</CardTitle>
          <CardDescription>Key tables and collections</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { title: 'PostgreSQL (Primary)', tables: ['scan_jobs', 'alerts', 'users', 'devices', 'api_keys', 'settings'] },
              { title: 'MongoDB (Analytics)', collections: ['incidents', 'audit_trail', 'notifications', 'review_queue', 'rule_stats'] },
              { title: 'Redis (Cache/Queue)', keys: ['session:*', 'scan:queue:*', 'rate_limit:*', 'socket:*', 'demo:*'] },
            ].map((db) => (
              <div key={db.title} className="glass-panel p-4 rounded-lg border border-white/10 bg-white/[0.03]">
                <h4 className="font-semibold text-white mb-3">{db.title}</h4>
                <ul className="space-y-1 text-sm text-gray-300">
                  {Object.entries(db).filter(([k]) => k !== 'title').flatMap(([, items]) => {
                    return items.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                      <code className="font-mono text-xs">{item}</code>
                    </li>
))
                    })}
                </ul>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Globe size={20} className="text-blue-400" /> Environment Variables</CardTitle>
          <CardDescription>Required and optional configuration</CardDescription>
        </CardHeader>
        <CardContent>
          <CodeBlock code={`# Required
DATABASE_URL=postgresql://user:pass@localhost:5432/sentinelsoc
MONGODB_URI=mongodb://localhost:27017/sentinelsoc
REDIS_URL=redis://localhost:6379
JWT_SECRET=[generate with: openssl rand -base64 32]
JWT_EXPIRY=8h

# Optional
VITE_GOOGLE_MAPS_API_KEY=your-google-maps-key
DEMO_MODE=true
LOG_LEVEL=info
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_MAX=100
VIRUSTOTAL_API_KEY=your-vt-key
OPENAI_API_KEY=your-openai-key`} />
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><KeyRound size={20} className="text-purple-400" /> Security Checklist</CardTitle>
          <CardDescription>Production hardening steps</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              'Change default JWT_SECRET and API keys',
              'Enable HTTPS with valid TLS certificates',
              'Configure firewall rules (deny by default)',
              'Set up database backups and point-in-time recovery',
              'Enable audit logging for all admin actions',
              'Configure rate limiting on all public endpoints',
              'Set up monitoring alerts for critical metrics',
              'Disable DEMO_MODE in production',
              'Rotate API keys quarterly',
              'Run security scan on container images',
            ].map((item, i) => (
              <label key={i} className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" className="w-4 h-4 rounded border-border-subtle bg-surface-panel text-accent focus:ring-accent" />
                <span className="text-sm text-gray-300">{item}</span>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  </PageShell>
);

export default DeploymentPage;