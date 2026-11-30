# SentinelSOC Deployment Checklist

## Local Docker Deployment (Development)

### Linux/macOS/Git Bash
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Edit `backend/.env` and `frontend/.env` with your local settings.

### Windows PowerShell 5.1+
```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```
Edit `backend/.env` and `frontend/.env` with your local settings.

2. Build and start the full stack:
```bash
docker compose -f infra/docker-compose.yml up --build -d
```
```powershell
docker compose -f infra/docker-compose.yml up --build -d
```

3. Open the app:
```text
Frontend: http://localhost:5173
Backend health: http://localhost:4000/health
Backend API: http://localhost:4000/api
```

### Health Endpoints

| Endpoint | Purpose | Used By |
|----------|---------|---------|
| `GET /health` | Lightweight liveness probe. Returns `{ "status": "ok", "timestamp": "..." }` immediately. No external dependencies. | Render `healthCheckPath` |
| `GET /health/detailed` | Operational diagnostics. Checks Redis (if enabled) and rules engine. Returns `{ "status": "UP", "redis_connected": "...", "rules_active": true }`. | Operators, monitoring |

> **Note**: `/health` does not verify database connectivity. `/health/detailed` is not used by Render's liveness probe.

The frontend container proxies `/api/*` to the backend container via nginx.

## Production Deployment on Render (Free Tier)

See [RENDER_DEPLOY.md](RENDER_DEPLOY.md) for complete Render deployment instructions.

### Required External Services (Free Tier)
- **Neon PostgreSQL**: Managed PostgreSQL with SSL
- **MongoDB Atlas**: Managed MongoDB (M0 cluster)

### Required Environment Variables (Backend)

| Variable | Required | Description |
|----------|----------|-------------|
| `NODE_ENV` | Yes | `production` |
| `PORT` | Yes | `4000` (Render sets this) |
| `JWT_SECRET` | Yes | 32+ char random string |
| `CORS_ORIGIN` | Yes | Frontend URL (e.g., `https://sentinelsoc-dashboard-dauo.onrender.com`) |
| `DATABASE_URL` | Yes | Neon connection string with `sslmode=require` |
| `MONGO_URI` | Yes | Atlas connection string (`mongodb+srv://...`) |
| `DEMO_ADMIN_EMAIL` | Yes | `admin@sentinel.soc` |
| `DEMO_ADMIN_PASS` | Yes | Strong password (set as secret) |
| `VT_API_KEY` | No | VirusTotal API key |
| `USE_REDIS` | No | `false` (in-memory queue) |
| `INIT_DB` | No | `false` (manual schema init) |
| `DEMO_MODE` | No | `false` |
| `AUTO_RESPONDER_ENABLED` | No | `false` |
| `DRY_RUN` | No | `true` |

### Required Environment Variables (Frontend)

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_API_URL` | Yes | Backend API URL (e.g., `https://sentinelsoc-api-dauo.onrender.com/api`) |

### Database Initialization

**PostgreSQL (Neon):**

**⚠️ IMPORTANT:** Production schema initialization requires explicit approval. This is a one-time manual step after infrastructure is provisioned.

**Linux/macOS/Git Bash:**
```bash
# Step 1: Core schema (required)
psql "$DATABASE_URL" -f backend/src/db/init.sql

# Step 2: Report history migration (required for Reporting feature)
psql "$DATABASE_URL" -f backend/src/db/migrations/001_report_history.sql
```

**Windows PowerShell 5.1+:**
```powershell
# Step 1: Core schema (required)
psql $env:DATABASE_URL -f backend/src/db/init.sql

# Step 2: Report history migration (required for Reporting feature)
psql $env:DATABASE_URL -f backend/src/db/migrations/001_report_history.sql
```

**MongoDB (Atlas):** Collections created automatically on first write.

## Manual Service Deployment (Non-Docker)

### Backend
```bash
cd backend
npm ci
npm start
```
```powershell
cd backend
npm ci
npm start
```

### Frontend
```bash
cd frontend
npm ci
npm run build
# Serve dist/ with any static file server (nginx, Vercel, Netlify, Render Static)
```
```powershell
cd frontend
npm ci
npm run build
# Serve dist/ with any static file server (nginx, Vercel, Netlify, Render Static)
```

Set `VITE_API_URL` to your backend URL:
```env
VITE_API_URL=https://sentinelsoc-api-dauo.onrender.com/api
```

## Security Checklist

- [ ] `JWT_SECRET` is 32+ characters and stored as secret
- [ ] `DEMO_ADMIN_PASS` is strong and stored as secret
- [ ] `CORS_ORIGIN` matches frontend URL exactly (no wildcard)
- [ ] `DATABASE_URL` uses SSL (`sslmode=require`)
- [ ] `MONGO_URI` uses `mongodb+srv://` with TLS
- [ ] `INIT_DB=false` in production
- [ ] `USE_REDIS=false` (no Redis on free tier)
- [ ] `AUTO_RESPONDER_ENABLED=false`
- [ ] `DRY_RUN=true`
- [ ] `DEMO_MODE=false`
- [ ] No `.env` files committed to Git
- [ ] Rotate `DEMO_ADMIN_PASS` after first login
- [ ] Replace demo auth with real IdP for production use

## Free Tier Limitations

- Render Free services spin down after 15 min inactivity (cold starts ~30s).
- Neon Free: 0.5 GB storage, 100 compute hours/month.
- MongoDB Atlas M0: 512 MB storage.
- No persistent file storage (logs lost on restart).
- Background workers not available (in-memory queue only).

