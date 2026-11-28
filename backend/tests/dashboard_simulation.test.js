const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation(() => ({
    add: jest.fn().mockResolvedValue({ id: 'mock-job-id' }),
  })),
  Worker: jest.fn(),
}));

jest.mock('../src/db', () => ({
  query: jest.fn(),
}));

jest.mock('../src/services/scanService', () => ({
  createScanJob: jest.fn().mockResolvedValue({ job_id: 'mock-scan-id', status: 'pending' }),
}));

jest.mock('../src/services/deviceService', () => ({
  registerDevice: jest.fn().mockResolvedValue({ device_id: 'mock-device-id', status: 'active' }),
}));

describe('Dashboard, Simulation & Scripted Demo Tests', () => {
  let adminToken;

  beforeAll(async () => {
    const loginRes = await request(app).post('/api/login').send({
      email: 'admin@sentinel.soc',
      password: 'SentinelDemo123!',
    });
    adminToken = loginRes.body.token;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    db.query.mockResolvedValue({ rows: [] });
  });

  describe('GET /api/dashboard/summary', () => {
    it('should reject unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/dashboard/summary');
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/Unauthorized/i);
    });

    it('should reject request with invalid token with 401', async () => {
      const res = await request(app)
        .get('/api/dashboard/summary')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/Unauthorized/i);
    });

    it('should return consolidated summary data for authenticated user', async () => {
      const res = await request(app)
        .get('/api/dashboard/summary?hours=24')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('metrics');
      expect(res.body.data).toHaveProperty('recentAlerts');
      expect(res.body.data).toHaveProperty('recentIncidents');
      expect(res.body.data).toHaveProperty('userRisks');
      expect(res.body.data).toHaveProperty('severityDistribution');
      expect(res.body.data).toHaveProperty('scanStats');
      expect(res.body.data).toHaveProperty('incidentTrends');
    });
  });

  describe('POST /api/simulate-attack', () => {
    it('should reject unauthenticated simulation request with 401', async () => {
      const res = await request(app).post('/api/simulate-attack').send({});
      expect(res.status).toBe(401);
    });

    it('should safely dispatch simulated cyber attack and return success', async () => {
      const res = await request(app)
        .post('/api/simulate-attack')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ targetUser: 'test_analyst' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toMatch(/simulated successfully/i);
      expect(res.body.data.eventsDispatched).toBe(3);
    });

    it('should throttle rapid repeated simulation attempts with 429 and retryAfter', async () => {
      // Trigger simulation immediately after previous
      const res = await request(app)
        .post('/api/simulate-attack')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ targetUser: 'test_analyst' });

      expect(res.status).toBe(429);
      expect(res.body.success).toBe(false);
      expect(res.body).toHaveProperty('retryAfter');
      expect(res.body.error).toMatch(/cooldown/i);
    });
  });

  describe('POST /api/demo/run-scripted and status/stop', () => {
    it('should reject unauthenticated scripted demo with 401', async () => {
      const res = await request(app).post('/api/demo/run-scripted');
      expect(res.status).toBe(401);
    });

    it('should return demo status', async () => {
      const res = await request(app)
        .get('/api/demo/status')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('status');
    });

    it('should execute scripted demo scenario steps safely', async () => {
      const res = await request(app)
        .post('/api/demo/run-scripted')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('scenario');
      expect(res.body.data.stepsExecuted).toBeGreaterThanOrEqual(1);
    }, 15000);

    it('should handle stop demo request gracefully', async () => {
      const res = await request(app)
        .post('/api/demo/stop')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
