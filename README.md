# 🛡️ SentinelSOC

## Enterprise Security Operations Center (SOC) Simulation Platform

SentinelSOC is a modern cybersecurity dashboard that simulates real-world Security Operations Center workflows. It provides threat monitoring, incident investigation, attack simulation, security analytics, and analyst response capabilities through an interactive web-based platform.

---

## 🔗 Live Demo & Repository

- **Live Demo:** https://sentinelsoc-dashboard.onrender.com
- **Repository:** https://github.com/om-bhadauria/Project.2.-SentinalSOC

---

# 📖 Overview

Organizations face thousands of security events every day.

SentinelSOC provides a centralized platform where security analysts can monitor threats, investigate incidents, analyze suspicious activities, and simulate cyber attacks within a realistic, safely sandboxed SOC environment.

The project demonstrates practical cybersecurity concepts including threat detection, incident response, security monitoring, authentication security, and event correlation.

---

# ✨ Features

## 🛡️ Security Operations Dashboard
- Single-request aggregated summary (`GET /api/dashboard/summary`) with automated 60s background polling
- Real-time rate-limit awareness (`Retry-After` header extraction, exponential backoff, and countdown banners)
- Security posture monitoring, MTTR calculation, and critical alert metrics
- Live alerts panel, user risk scoring table, incident trends, and scan telemetry
- Responsive collapsible sidebar with persistent state across page reloads

## 🚨 Threat Detection & Rules Engine
Simulated cyber attack detection including:
- Credential Stuffing & Brute Force Logins
- Phishing Attempts & Malicious URL Clicks
- Malware Beacon Activity & Suspicious IP Connections
- Impossible Travel & Geographic Anomaly Logins
- Account Takeover & Keystroke Dynamics Anomalies
- Automated incident correlation and severity scoring

## ⚡ Safe Attack Simulation & Scripted Scenarios
- **Simulate Cyber Attack:** Authenticated trigger (`POST /api/simulate-attack`) executing synthetic multi-stage attack telemetry through the rules engine and event queue, persisting real alerts and incidents to PostgreSQL while strictly enforcing `DRY_RUN=true`. Built-in 3-second cooldown throttle prevents request abuse.
- **Run Scripted Demo:** Backend orchestrator (`POST /api/demo/run-scripted`) executing `seed/demo_scenario.json` sequentially with step-by-step progress tracking, WebSocket (`demo:progress`) broadcasts, concurrency locking, and safe cancellation (`POST /api/demo/stop`).
- **Zero Destructive Actions:** No actual exploits, no external attack traffic, and strictly sandboxed demonstrative payloads.

## 📊 Threat Intelligence & Incident Investigation
- Live threat stream and severity indicators
- Affected asset visibility and MITRE ATT&CK mapping
- Comprehensive incident timelines: Detection → Investigation → Containment → Mitigation → Resolution
- Evidence collection and audit logging for analyst actions

---

# 🏗️ Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React + Vite)                  │
│   • AppShell & Collapsible Sidebar (w-[4.5rem] ↔ w-72)     │
│   • Consolidated Dashboard Poller (useDashboardSummary)     │
│   • Single Unified API Client (apiFetch with JWT injection) │
│   • Live Rate-Limit Banner (429 handling & Retry-After)     │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP /api (Vite Proxy: 4000)
                               │ WebSocket (Socket.IO)
┌──────────────────────────────▼──────────────────────────────┐
│                 Backend API (Node.js / Express)             │
│   • Auth Middleware (JWT Verification, Demo Token Auth)     │
│   • Rate Limiters (apiLimiter, authLimiter, scanLimiter)    │
│   • Audit Logging & Response Safety Controller (DRY_RUN)    │
└──────────────┬──────────────────────────────┬───────────────┘
               │                              │
┌──────────────▼─────────────┐ ┌──────────────▼───────────────┐
│ Simulation & Demo Engine   │ │     Detection Pipeline       │
│ • POST /api/simulate-attack│ │ • Rules Engine (Correlation) │
│ • POST /api/demo/run-script│ │ • Event Queue (Redis/Memory) │
│ • Concurrency Lock & Throttle│ │ • Keystroke & URL Scanners │
└──────────────┬─────────────┘ └──────────────┬───────────────┘
               │                              │
┌──────────────▼──────────────────────────────▼───────────────┐
│                       Data Layer                            │
│   • PostgreSQL (Port 5432): Alerts, Scans, Audits, Rules    │
│   • MongoDB (Port 27017): Incidents, Reports, Evidence      │
└─────────────────────────────────────────────────────────────┘
```

---

# 🛠️ Technology Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide React, Zustand, Socket.IO Client
- **Backend:** Node.js, Express.js, PostgreSQL (`pg`), MongoDB (`mongoose`), Socket.IO, JSON Web Tokens, Helmet, Express Rate Limit
- **Testing:** Jest, Supertest, Node Test Runner, ESLint
- **Infrastructure:** Docker-free local execution support, Windows native services

---

# ⚙️ Local Development Setup

### 1. Prerequisites
- **Node.js:** v18+ or v20+
- **PostgreSQL:** Running on port 5432 (default database: `sentinelsoc`, user: `socadmin`, password: `socpassword`)
- **MongoDB:** Running on port 27017 (default database: `sentinelsoc`)

### 2. Environment Configuration
Ensure `backend/.env` contains the required security safeguards:
```ini
NODE_ENV=development
PORT=4000
JWT_SECRET=supersecretjwtkey_sentinelsoc_demo_change_in_prod
DEMO_ADMIN_EMAIL=admin@sentinel.soc
DEMO_ADMIN_PASS=your-strong-password-here
DEMO_MODE=true
DRY_RUN=true
AUTO_RESPONDER_ENABLED=false
USE_REDIS=false
DB_HOST=localhost
DB_PORT=5432
DB_USER=socadmin
DB_PASSWORD=socpassword
DB_NAME=sentinelsoc
MONGODB_URI=mongodb://localhost:27017/sentinelsoc
FRONTEND_URL=http://localhost:5173
```

Ensure `frontend/.env` points to the proxy endpoint:
```ini
VITE_API_URL=/api
```

### 3. Install Dependencies
```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 4. Initialize Database
```bash
# Seed initial schema and admin user
cd backend
npm run db:init
```

### 5. Start Backend & Frontend
In Terminal 1 (Backend):
```bash
cd backend
npm start
# Server listens on http://localhost:4000
```

In Terminal 2 (Frontend):
```bash
cd frontend
npm run dev
# Vite dev server runs on http://localhost:5173
```

### 6. Login
- Open `http://localhost:5173`
- Default Demo Admin Credentials:
  - **Email:** `admin@sentinel.soc`
  - **Password:** Set via `DEMO_ADMIN_PASS` in `backend/.env` (generate a strong password)

---

# 📡 Key API Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| `POST` | `/api/auth/login` | Authenticate and obtain signed JWT | No (Rate limited: 20/15min) |
| `POST` | `/api/auth/logout` | Invalidate session | No |
| `GET` | `/api/dashboard/summary` | Consolidated metrics, alerts, incidents, trends | Yes (Bearer Token) |
| `POST` | `/api/simulate-attack` | Dispatch synthetic attack event chain (3s throttle) | Yes (Bearer Token) |
| `POST` | `/api/demo/run-scripted` | Run canonical 5-step scripted demo scenario | Yes (Bearer Token) |
| `GET` | `/api/demo/status` | Query active scripted demo execution progress | Yes (Bearer Token) |
| `POST` | `/api/demo/stop` | Safely cancel/abort active scripted demo run | Yes (Bearer Token) |
| `GET` | `/api/alerts` | Query security alerts | Yes (Bearer Token) |
| `GET` | `/api/incidents` | Query escalated incidents | Yes (Bearer Token) |
| `POST` | `/api/scan/url` | Submit URL for phishing evaluation | Yes (Bearer Token) |

---

# 🧪 Automated Testing

### Backend Test Suite
The backend uses Jest with Supertest for API contract and security testing:
```bash
cd backend
npm test
```
*Executes 6 test suites and 34 assertions covering auth flow, dashboard consolidation, rate limiting, cyberattack simulation throttle, scripted demo lifecycle, and incident resolution.*

### Frontend Test Suite
The frontend utilizes the native Node.js test runner for unit tests:
```bash
cd frontend
npm test
```
*Validates sidebar state persistence, Tailwind v4 width classes, token storage helpers, `ApiError` 429/401 handling, and simulation client triggers.*

### Code Quality & Build Checks
```bash
# Frontend ESLint verification
cd frontend
npm run lint

# Frontend Production Build verification
cd frontend
npm run build
```

---

# ⚠️ Known Limitations & Safety Controls

1. **Safety Dry-Run Mode:** `DRY_RUN=true` is strictly enforced. Automated responses will simulate firewall blocks and account locks without altering local firewall rules or executing disruptive network operations.
2. **Rate Limiting Policies:** The backend enforces `apiLimiter` (100 req / 15 min per IP) and `authLimiter` (20 req / 15 min per IP). The frontend handles HTTP 429 honestly by pausing polling and displaying a live countdown banner based on `Retry-After`.
3. **Simulation Cooldown:** `POST /api/simulate-attack` has a mandatory 3-second cooldown between calls to prevent DOS/event flooding.
4. **Scripted Demo Concurrency:** Only one scripted demo scenario can run concurrently. Subsequent requests return HTTP 409 Conflict until the current scenario completes or is cancelled via `POST /api/demo/stop`.
5. **In-Memory Fallback:** When Redis is disabled (`USE_REDIS=false`), queue processing operates using an in-memory event emitter. State is preserved in PostgreSQL and MongoDB.

---

# 👨‍💻 Authors & Acknowledgments

- **Om Bhadouriya** (GitHub: [@om-bhadauria](https://github.com/om-bhadauria), LinkedIn: [ombhadauria](https://www.linkedin.com/in/ombhadauria))
- **Madhusudhan Singh**

---

## 🛡️ SentinelSOC
*Detect • Investigate • Respond*
Enterprise Security Operations Center Simulation Platform

