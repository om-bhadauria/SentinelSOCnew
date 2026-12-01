# SentinelSOC

**Enterprise Security Operations Center Simulation Platform**

A production-grade cybersecurity dashboard that simulates real-world SOC workflows — threat monitoring, incident investigation, attack simulation, security analytics, and analyst response capabilities through an interactive web-based platform.

---

## Live Demo & Repository

| Platform | URL |
|----------|-----|
| **Live Frontend** | [https://sentinelsoc-dashboard-dauo.onrender.com](https://sentinelsoc-dashboard-dauo.onrender.com) |
| **Backend API** | [https://sentinelsoc-api-dauo.onrender.com](https://sentinelsoc-api-dauo.onrender.com) |
| **Health Check** | [https://sentinelsoc-api-dauo.onrender.com/health](https://sentinelsoc-api-dauo.onrender.com/health) |
| **GitHub Repository** | [github.com/om-bhadauria/SentinelSOCnew](https://github.com/om-bhadauria/SentinelSOCnew) |

> **Note**: Render Free tier services spin down after 15 minutes of inactivity. Initial load may take 30–60 seconds on cold start.

---

## Screenshots

### Login Page
![SentinelSOC Login Page](docs/assets/login-page.png)
*Authentication Command Center — secure sign-in with demo credentials, adaptive MFA-ready design, and local account creation fallback.*

> **Screenshots captured**: `login-page.png` (97 KB, 1440×900 viewport) — captured from production deployment.
>
> **Screenshots needed** (require authenticated session): The following pages require valid demo credentials to access. The production `DEMO_ADMIN_PASS` is stored as a secret in Render and not publicly available.
> - `dashboard.png` — Main SOC dashboard at `/` (KPIs, charts, panels)
> - `incidents-page.png` — Incident management at `/incidents` (table, filters, detail drawer)
> - `alerts-page.png` — Threat alerts at `/alerts` (live stream, severity filters)
> - `investigation-workspace.png` — Incident detail drawer at `/incidents/:id` (timeline, evidence, MITRE mapping, response actions)

---

## Project Overview

### Problem Statement

Organizations face thousands of security events daily across identity, network, and endpoint surfaces. Security analysts require a centralized platform to:

- **Correlate** disparate alerts into actionable incidents
- **Investigate** threats with full context — timelines, evidence, MITRE ATT&CK mapping
- **Simulate** attack scenarios safely for training and validation
- **Respond** through automated and manual containment actions
- **Measure** security posture with MTTR, risk scoring, and trend analytics

### Solution

SentinelSOC provides a realistic, safely sandboxed SOC environment demonstrating practical cybersecurity concepts:

- **Threat Detection** — Rules engine correlating multi-source telemetry
- **Incident Response** — Investigation workspaces with evidence collection and audit trails
- **Attack Simulation** — Synthetic multi-stage attack chains with zero destructive actions
- **Identity Risk** — User behavior analytics, keystroke dynamics, impossible travel detection
- **Threat Intelligence** — OpenPhish integration, VirusTotal enrichment, indicator management
- **SOAR Capabilities** — Playbook-driven response with dry-run enforcement

---

## Key Features & Functional Modules

### Security Operations Dashboard
- **Consolidated Summary API** — Single `GET /api/dashboard/summary` call replaces 6+ separate requests
- **Real-time Polling** — 60-second background refresh with exponential backoff
- **Rate-Limit Awareness** — `Retry-After` header extraction, live countdown banners, polling pause
- **Security Posture** — Dynamic posture calculation (Secure / Elevated / Critical)
- **KPIs** — Active threats, MTTR, critical alerts, quarantined devices, high-risk users
- **Responsive Sidebar** — Collapsible navigation with persistent state (`localStorage`)

### Threat Detection & Rules Engine
| Attack Vector | Detection Capability |
|---------------|---------------------|
| Credential Stuffing | Failed login correlation, rate analysis |
| Brute Force | Sequential attempt patterns, IP reputation |
| Phishing Attempts | URL scanning, OpenPhish feed correlation |
| Malicious URL Clicks | Real-time URL reputation via VirusTotal |
| Malware Beacon Activity | C2 pattern detection, interval analysis |
| Suspicious IP Connections | Threat intel matching, geo-anomaly scoring |
| Impossible Travel | Geographic velocity calculation |
| Account Takeover | Behavioral deviation, session anomalies |
| Keystroke Dynamics | Typing rhythm analysis for continuous auth |

- Automated incident correlation and severity scoring
- MITRE ATT&CK tactic/technique mapping
- Configurable rule weights and thresholds

### Safe Attack Simulation & Scripted Scenarios
- **Simulate Cyber Attack** — `POST /api/simulate-attack` triggers synthetic multi-stage telemetry through rules engine → event queue → PostgreSQL persistence with `DRY_RUN=true` enforcement and 3-second cooldown throttle
- **Run Scripted Demo** — `POST /api/demo/run-scripted` executes `seed/demo_scenario.json` with step-by-step WebSocket progress broadcasts (`demo:progress`), concurrency locking, and safe cancellation via `POST /api/demo/stop`
- **Zero Destructive Actions** — No actual exploits, no external attack traffic, strictly sandboxed demonstrative payloads

### Threat Intelligence & Incident Investigation
- Live threat stream with severity indicators
- Affected asset visibility and MITRE ATT&CK mapping
- Comprehensive incident timelines: **Detection → Investigation → Containment → Mitigation → Resolution**
- Evidence collection and audit logging for all analyst actions
- Playbook-driven response with approval workflows

### Identity & Access Security
- Adaptive authentication with risk-based challenges
- Continuous authentication via behavioral biometrics
- Device fingerprinting and trust scoring
- MFA enforcement and session management

### Reporting & Analytics
- Executive and technical report generation
- Persistent report history with organization isolation
- Trend analysis: incident volume, MTTR, threat categories
- Export capabilities (CSV, PDF-ready data)

---

## Technology Stack

### Frontend
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![TypeScript](https://img.shields.io/badge/JavaScript-ESM-F7DF1E?logo=javascript&logoColor=black)
![Zustand](https://img.shields.io/badge/Zustand-5-000000?logo=zustand&logoColor=white)
![Socket.IO Client](https://img.shields.io/badge/Socket.IO-Client-010101?logo=socket.io&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-3-FF6B35?logo=recharts&logoColor=white)
![Lucide React](https://img.shields.io/badge/Lucide_React-Icons-FFFFFF?logo=lucide&logoColor=black)

### Backend
![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socket.io&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-Auth-000000?logo=jsonwebtokens&logoColor=white)
![Helmet](https://img.shields.io/badge/Helmet-Security-000000?logo=helmet&logoColor=white)
![Express Rate Limit](https://img.shields.io/badge/Rate_Limit-Express-000000?logo=express&logoColor=white)
![BullMQ](https://img.shields.io/badge/BullMQ-Queue-EA580C?logo=bullmq&logoColor=white)
![Winston](https://img.shields.io/badge/Winston-Logging-345587?logo=winston&logoColor=white)

### Testing & Quality
![Jest](https://img.shields.io/badge/Jest-Testing-C21325?logo=jest&logoColor=white)
![Supertest](https://img.shields.io/badge/Supertest-API-000000?logo=supertest&logoColor=white)
![Node Test Runner](https://img.shields.io/badge/Node_Test_Runner-Built_in-339933?logo=node.js&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-Linting-4B32C3?logo=eslint&logoColor=white)

### Infrastructure
![Docker](https://img.shields.io/badge/Docker-Containerization-2496ED?logo=docker&logoColor=white)
![Render](https://img.shields.io/badge/Render-Deployment-46E3B7?logo=render&logoColor=white)
![Neon](https://img.shields.io/badge/Neon-PostgreSQL-0078D4?logo=neon&logoColor=white)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB_Atlas-Cloud-47A248?logo=mongodb&logoColor=white)

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (React + Vite)"]
        direction TB
        AppShell["AppShell & Collapsible Sidebar\nw-[4.5rem] ↔ w-72"]
        DashboardPoller["Consolidated Dashboard Poller\nuseDashboardSummary hook"]
        APIClient["Unified API Client\napiFetch with JWT injection"]
        RateLimitBanner["Live Rate-Limit Banner\n429 handling & Retry-After"]
        WSClient["Socket.IO Client\nReal-time updates"]
    end

    subgraph Proxy["Vite Dev Proxy / Nginx"]
        HTTPProxy["HTTP /api → Backend:4000"]
        WSProxy["WebSocket /socket.io"]
    end

    subgraph Server["Backend API (Node.js / Express)"]
        direction TB
        AuthMiddleware["Auth Middleware\nJWT Verification + Demo Token"]
        RateLimiters["Rate Limiters\napiLimiter • authLimiter • scanLimiter"]
        AuditLogging["Audit Logging & Response Safety\nDRY_RUN Enforcement"]
        APIRoutes["API Routes\nREST + WebSocket"]
    end

    subgraph Services["Core Services"]
        direction TB
        SimEngine["Simulation & Demo Engine\n• POST /api/simulate-attack\n• POST /api/demo/run-scripted\n• Concurrency Lock & Throttle"]
        DetectionPipeline["Detection Pipeline\n• Rules Engine (Correlation)\n• Event Queue (Redis/Memory)\n• Keystroke & URL Scanners"]
        ThreatIntel["Threat Intelligence\n• OpenPhish Ingestion\n• VirusTotal Enrichment\n• Indicator Management"]
        ResponseEngine["Response & Playbook Engine\n• SOAR Actions (Dry-run)\n• Approval Workflows\n• Evidence Collection"]
    end

    subgraph Data["Data Layer"]
        direction TB
        Postgres["PostgreSQL (Port 5432)\n• Alerts, Scans, Audits, Rules\n• Devices, Playbooks, Evidence\n• Report History, Scan Findings"]
        MongoDB["MongoDB (Port 27017)\n• Incidents, Reports, Evidence\n• Threat Indicators, Intel Sources\n• Ingestion/Enrichment Logs"]
        Redis["Redis (Optional)\n• BullMQ Job Queue\n• Session Cache\n• USE_REDIS=false on Free tier"]
    end

    Client --> Proxy
    Proxy --> Server
    Server --> Services
    Services --> Data
    WSClient -.-> WSProxy
    WSProxy -.-> Server

    style Client fill:#0a0f1a,stroke:#14b8a6,stroke-width:2px,color:#ffffff
    style Proxy fill:#0f172a,stroke:#14b8a6,stroke-width:1px,color:#ffffff,stroke-dasharray: 5 5
    style Server fill:#0a0f1a,stroke:#14b8a6,stroke-width:2px,color:#ffffff
    style Services fill:#0f172a,stroke:#06b6d4,stroke-width:1px,color:#ffffff
    style Data fill:#0a0f1a,stroke:#06b6d4,stroke-width:2px,color:#ffffff
```

### Architecture Highlights

| Layer | Technology | Key Characteristics |
|-------|------------|---------------------|
| **Frontend** | React 19 + Vite | ESM, lazy-loaded routes, Tailwind v4, glass-morphism UI |
| **State** | Zustand | Persistent sidebar, demo workspace hydration, token management |
| **Real-time** | Socket.IO | Authenticated WebSocket, event-driven dashboard updates |
| **API** | Express.js | JWT auth, rate limiting, Helmet security, structured logging |
| **Queue** | BullMQ / In-memory | Redis-backed (optional), graceful fallback to EventEmitter |
| **Relational** | PostgreSQL | UUID PKs, JSONB for flexible metadata, triggers for `updated_at` |
| **Document** | MongoDB | Incidents, threat intel, audit logs, flexible schemas |
| **Safety** | DRY_RUN enforcement | All responder actions logged only, zero destructive operations |

---

## Application Workflow

```mermaid
sequenceDiagram
    participant Analyst as Security Analyst
    participant Frontend as React Dashboard
    participant Backend as Express API
    participant Queue as Event Queue
    participant Rules as Rules Engine
    participant PG as PostgreSQL
    participant Mongo as MongoDB
    participant WS as Socket.IO

    Note over Analyst,WS: Authentication Flow
    Analyst->>Frontend: Access https://sentinelsoc-dashboard-dauo.onrender.com
    Frontend->>Analyst: Render LoginPage (Sign in / Sign up)
    Analyst->>Frontend: Submit credentials (admin@sentinel.soc)
    Frontend->>Backend: POST /api/auth/login
    Backend->>Frontend: Signed JWT (access + refresh)
    Frontend->>Frontend: Store tokens, hydrate demo workspace
    Frontend->>Backend: WebSocket connect with JWT
    Backend->>WS: Authenticate socket, join user room

    Note over Analyst,WS: Dashboard Initialization
    Frontend->>Backend: GET /api/dashboard/summary (24h window)
    Backend->>PG: Query alerts, incidents, metrics, trends
    Backend->>Mongo: Query threat intel, user risks
    Backend->>Frontend: Consolidated JSON response
    Frontend->>Analyst: Render Dashboard with KPIs, charts, panels

    Note over Analyst,WS: Attack Simulation
    Analyst->>Frontend: Click "Simulate Attack"
    Frontend->>Backend: POST /api/simulate-attack (Bearer JWT)
    Backend->>Backend: Check 3s cooldown, DRY_RUN=true
    Backend->>Queue: Enqueue synthetic attack events
    Queue->>Rules: Process events through correlation rules
    Rules->>PG: Persist generated alerts
    Rules->>Mongo: Create correlated incidents
    Rules->>WS: Broadcast new alerts/incidents
    WS->>Frontend: Real-time update via socket events
    Frontend->>Analyst: Live dashboard refresh (no poll needed)

    Note over Analyst,WS: Scripted Demo Scenario
    Analyst->>Frontend: Click "Run Scripted Demo"
    Frontend->>Backend: POST /api/demo/run-scripted
    Backend->>Backend: Acquire concurrency lock
    Backend->>Queue: Sequential scenario steps (seed/demo_scenario.json)
    Backend->>WS: Broadcast demo:progress per step
    WS->>Frontend: Update progress indicator
    Backend->>Backend: Release lock on completion/cancellation

    Note over Analyst,WS: Incident Investigation
    Analyst->>Frontend: Navigate to /incidents/:id
    Frontend->>Backend: GET /api/incidents/:id + timeline
    Backend->>PG: Fetch incident, evidence, audit events
    Backend->>Mongo: Fetch related alerts, threat intel
    Backend->>Frontend: Complete investigation context
    Analyst->>Frontend: Review timeline, evidence, MITRE mapping
    Analyst->>Frontend: Execute response action (quarantine, block, MFA)
    Frontend->>Backend: POST /api/response/execute (dry-run)
    Backend->>PG: Log response_request (is_dry_run=true)
    Backend->>WS: Broadcast action confirmation
```

---

## Installation & Local Setup

### Prerequisites

| Requirement | Version | Notes |
|-------------|---------|-------|
| **Node.js** | ≥ 20.0.0 | LTS recommended |
| **PostgreSQL** | ≥ 15 | Running on port 5432 |
| **MongoDB** | ≥ 6.0 | Running on port 27017 |
| **Git** | Latest | For cloning |

> **Windows**: Use PowerShell 5.1+ for all commands below.

### 1. Clone Repository

```bash
git clone https://github.com/om-bhadauria/SentinelSOCnew.git
cd SentinelSOCnew
```

### 2. Environment Configuration

Create environment files from examples:

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env
```

#### Backend `.env` (Required Variables)

```ini
# Application
NODE_ENV=development
PORT=4000

# Security (generate strong values for production)
JWT_SECRET=supersecretjwtkey_sentinelsoc_demo_change_in_prod
DEMO_ADMIN_EMAIL=admin@sentinel.soc
DEMO_ADMIN_PASS=your-strong-password-here

# Safety Controls (DO NOT CHANGE FOR DEMO)
DEMO_MODE=true
DRY_RUN=true
AUTO_RESPONDER_ENABLED=false
USE_REDIS=false

# Database
DATABASE_URL=postgresql://socadmin:socpassword@localhost:5432/sentinelsoc
MONGO_URI=mongodb://localhost:27017/sentinelsoc

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:5173

# Optional Integrations
VT_API_KEY=your-virustotal-api-key
```

#### Frontend `.env`

```ini
VITE_API_URL=/api
```

> **Important**: The frontend uses Vite's proxy (`/api` → `http://localhost:4000`) configured in `vite.config.js`. Do not set `VITE_API_URL` to the full backend URL in development.

### 3. Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 4. Initialize Database

PostgreSQL schema initializes automatically on backend startup when `INIT_DB` is not `false`. For local development (default `INIT_DB=false` in `.env.example`), run manually:

```bash
# Core schema (required)
psql "postgresql://socadmin:socpassword@localhost:5432/sentinelsoc" -f backend/src/db/init.sql

# Report history migration (required for Reporting feature)
psql "postgresql://socadmin:socpassword@localhost:5432/sentinelsoc" -f backend/src/db/migrations/001_report_history.sql
```

MongoDB collections are created automatically on first write.

### 5. Start Services

**Terminal 1 — Backend:**
```bash
cd backend
npm start
# Server listens on http://localhost:4000
# Health: http://localhost:4000/health
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
# Vite dev server on http://localhost:5173
```

### 6. Access Application

1. Open `http://localhost:5173`
2. Sign in with:
   - **Email**: `admin@sentinel.soc`
   - **Password**: Value of `DEMO_ADMIN_PASS` from `backend/.env`
3. Or create a local account via "Sign up" (no backend required)

---

## Environment Configuration Reference

### Backend Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | Yes | `development` | `production` \| `development` |
| `PORT` | Yes | `4000` | HTTP server port |
| `JWT_SECRET` | Yes* | — | ≥32 chars in production |
| `DEMO_ADMIN_EMAIL` | Yes | `admin@sentinel.soc` | Demo admin identifier |
| `DEMO_ADMIN_PASS` | Yes* | — | Strong password, stored as secret |
| `CORS_ORIGIN` | Yes* | `http://localhost:5173` | Comma-separated origins (no wildcards) |
| `DATABASE_URL` | Yes* | — | PostgreSQL connection string |
| `MONGO_URI` | Yes* | — | MongoDB connection string |
| `VT_API_KEY` | No | `""` | VirusTotal API key for URL scanning |
| `USE_REDIS` | No | `false` | Enable Redis/BullMQ queue |
| `REDIS_URL` | No | `redis://redis:6379` | Redis connection string |
| `DEMO_MODE` | No | `true` | Background event generator |
| `DRY_RUN` | No | `true` | **Never disable in demo** |
| `AUTO_RESPONDER_ENABLED` | No | `false` | Automatic containment actions |
| `INIT_DB` | No | `false` | Auto-run schema on startup |
| `FRONTEND_URL` | No | `http://localhost:5173` | Used for CORS in development |

*Required in production; development defaults provided in config.

### Frontend Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `VITE_API_URL` | Yes | `/api` | API base path (proxied by Vite) |

---

## Testing

### Backend Test Suite

```bash
cd backend
npm test
```

**Coverage**: 6 test suites, 34 assertions covering:
- Authentication flow (login, logout, token validation)
- Dashboard consolidation (single summary endpoint)
- Rate limiting (429 handling, Retry-After)
- Cyberattack simulation throttle (3s cooldown)
- Scripted demo lifecycle (start, progress, stop, concurrency)
- Incident resolution workflows

### Frontend Test Suite

```bash
cd frontend
npm test
```

**Coverage**: Native Node.js test runner validating:
- Sidebar state persistence (`localStorage`)
- Tailwind v4 width class transitions
- Token storage helpers (access/refresh separation)
- `ApiError` 429/401 handling with retry logic
- Simulation client triggers and cooldown enforcement

### Code Quality & Build Verification

```bash
# Frontend linting
cd frontend
npm run lint

# Frontend production build
npm run build

# Backend linting
cd ../backend
npm run lint
```

---

## Security Considerations & Demo Limitations

### Safety Controls (Enforced)

| Control | Implementation | Purpose |
|---------|----------------|---------|
| **DRY_RUN Mode** | `DRY_RUN=true` hardcoded in Render deployment | All responder actions (quarantine, block, MFA) logged only — zero infrastructure changes |
| **Rate Limiting** | `apiLimiter`: 100 req/15min/IP; `authLimiter`: 20 req/15min/IP | Prevent abuse, brute force protection |
| **Simulation Cooldown** | 3-second minimum between `POST /api/simulate-attack` | Prevent event flooding, DOS |
| **Demo Concurrency Lock** | Single scripted demo execution at a time (HTTP 409 on conflict) | Resource isolation, predictable state |
| **In-Memory Queue Fallback** | `USE_REDIS=false` → EventEmitter-based queue | Free-tier compatible, no external Redis required |
| **JWT Security** | HS256, 30s clock tolerance, issuer/audience validation | Token integrity, replay prevention |
| **CORS Policy** | Exact origin matching, no wildcards, HTTPS enforced in prod | Cross-origin attack prevention |

### Known Limitations

1. **Free Tier Cold Starts** — Render services spin down after 15 min inactivity; first request takes 30–60s
2. **No Persistent File Storage** — Logs, uploads lost on restart (ephemeral filesystem)
3. **Background Workers Unavailable** — Free tier lacks Redis; in-memory queue only
4. **MongoDB Atlas Network Access** — Requires `0.0.0.0/0` on M0 Free (see [RENDER_DEPLOY.md](RENDER_DEPLOY.md) for mitigations)
5. **Demo Authentication Only** — No real IdP integration; replace for production use
6. **Schema Initialization Manual** — `INIT_DB=false` in production; run migrations explicitly

### What This Is Not

- ❌ **Production SIEM/SOAR** — Simulation platform for demonstration and learning
- ❌ **Real Attack Platform** — Zero external network traffic, no exploit execution
- ❌ **Compliance Certified** — No SOC 2, ISO 27001, or FedRAMP validation
- ❌ **Multi-Tenant SaaS** — Single-org demo architecture

---

## Roadmap

| Phase | Focus | Status |
|-------|-------|--------|
| **Phase 1** | Core SOC Dashboard & Alert Correlation | ✅ Complete |
| **Phase 2** | Incident Investigation Workspace | ✅ Complete |
| **Phase 3** | Attack Simulation & Scripted Demos | ✅ Complete |
| **Phase 4** | Threat Intelligence Integration (OpenPhish, VT) | ✅ Complete |
| **Phase 5** | Response Engine & Playbooks (DRY_RUN) | ✅ Complete |
| **Phase 6** | Device Management & Scan Orchestration | ✅ Complete |
| **Phase 7** | Reporting & Audit History | ✅ Complete |
| **Phase 8** | Adaptive Auth & Continuous Verification | ✅ Complete |
| **Future** | Multi-org tenancy, RBAC, real IdP integration | 📋 Planned |
| **Future** | MITRE ATT&CK Navigator integration | 📋 Planned |
| **Future** | Export to STIX/TAXII, MISP sync | 📋 Planned |

---

## Contributing

This is a portfolio demonstration project. Issues and pull requests are welcome for:

- Bug fixes and security improvements
- Documentation enhancements
- Test coverage expansion
- Accessibility improvements

**Before contributing:**
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/description`)
3. Ensure `npm run lint` and `npm test` pass in both `frontend/` and `backend/`
4. Submit a pull request with clear description

---

## License

This repository currently has no open-source license. Public visibility does not grant permission to reuse, modify, or redistribute the code.

---

## Authors & Acknowledgments

- **Om Bhadouriya** — [GitHub](https://github.com/om-bhadauria) · [LinkedIn](https://www.linkedin.com/in/ombhadauria)
- **Madhusudhan Singh**

---

## Appendix: Key API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `GET` | `/health` | Liveness probe (Render) | No |
| `GET` | `/health/detailed` | Readiness diagnostics | No |
| `POST` | `/api/auth/login` | Obtain JWT | No (rate limited) |
| `POST` | `/api/auth/logout` | Invalidate session | No |
| `GET` | `/api/dashboard/summary` | Consolidated metrics (24h) | Yes |
| `POST` | `/api/simulate-attack` | Trigger synthetic attack chain | Yes |
| `POST` | `/api/demo/run-scripted` | Execute scripted scenario | Yes |
| `GET` | `/api/demo/status` | Query demo progress | Yes |
| `POST` | `/api/demo/stop` | Cancel active demo | Yes |
| `GET` | `/api/alerts` | Query security alerts | Yes |
| `GET` | `/api/incidents` | Query escalated incidents | Yes |
| `GET` | `/api/incidents/:id` | Incident detail + timeline | Yes |
| `POST` | `/api/scan/url` | Submit URL for phishing eval | Yes |
| `POST` | `/api/response/execute` | Execute SOAR action (dry-run) | Yes |

Full API documentation available in [DEPLOYMENT.md](DEPLOYMENT.md) and [RENDER_DEPLOY.md](RENDER_DEPLOY.md).

---

*SentinelSOC — Detect • Investigate • Respond*
