const request = require('supertest');
const http = require('http');
const { Server } = require('socket.io');
const { io: ClientIO } = require('socket.io-client');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
const app = require('../src/app');

describe('CORS Configuration', () => {
  describe('Config normalization', () => {
    it('should export corsOrigin as an array', () => {
      expect(Array.isArray(config.corsOrigin)).toBe(true);
    });

    it('should have trimmed origins without empty entries', () => {
      for (const origin of config.corsOrigin) {
        expect(origin.trim()).toBe(origin);
        expect(origin.length).toBeGreaterThan(0);
      }
    });

    it('should not contain wildcards in production', () => {
      if (process.env.NODE_ENV === 'production') {
        for (const origin of config.corsOrigin) {
          expect(origin).not.toBe('*');
          expect(origin).not.toContain('*');
        }
      }
    });
  });

  describe('Express CORS middleware', () => {
    it('should allow configured origins', async () => {
      for (const origin of config.corsOrigin) {
        const res = await request(app)
          .get('/health')
          .set('Origin', origin);
        expect(res.statusCode).toBe(200);
        expect(res.headers['access-control-allow-origin']).toBe(origin);
      }
    });

    it('should reject unconfigured origins', async () => {
      const res = await request(app)
        .get('/health')
        .set('Origin', 'https://evil.com');
      // CORS error results in 500 due to error handler, but origin is rejected
      expect(res.statusCode).not.toBe(200);
    });

    it('should allow requests without origin (non-browser)', async () => {
      const res = await request(app).get('/health');
      expect(res.statusCode).toBe(200);
    });

    it('should include credentials header', async () => {
      const res = await request(app)
        .get('/health')
        .set('Origin', config.corsOrigin[0]);
      expect(res.headers['access-control-allow-credentials']).toBe('true');
    });
  });
});

describe('Health Endpoints', () => {
  describe('GET /health', () => {
    it('should return lightweight liveness response', async () => {
      const res = await request(app).get('/health');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('status', 'ok');
      expect(res.body).toHaveProperty('timestamp');
      expect(res.body).not.toHaveProperty('redis_connected');
      expect(res.body).not.toHaveProperty('rules_active');
    });

    it('should not expose secrets or sensitive data', async () => {
      const res = await request(app).get('/health');
      const bodyStr = JSON.stringify(res.body);
      expect(bodyStr).not.toContain('JWT_SECRET');
      expect(bodyStr).not.toContain('DATABASE_URL');
      expect(bodyStr).not.toContain('MONGO_URI');
      expect(bodyStr).not.toContain('DEMO_ADMIN_PASS');
    });
  });

  describe('GET /health/detailed', () => {
    it('should return detailed diagnostic response', async () => {
      const res = await request(app).get('/health/detailed');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('status', 'UP');
      expect(res.body).toHaveProperty('timestamp');
      expect(res.body).toHaveProperty('redis_connected');
      expect(res.body).toHaveProperty('rules_active');
    });

    it('should not expose secrets or sensitive data', async () => {
      const res = await request(app).get('/health/detailed');
      const bodyStr = JSON.stringify(res.body);
      expect(bodyStr).not.toContain('JWT_SECRET');
      expect(bodyStr).not.toContain('DATABASE_URL');
      expect(bodyStr).not.toContain('MONGO_URI');
      expect(bodyStr).not.toContain('DEMO_ADMIN_PASS');
    });
  });
});

describe('Socket.IO CORS Configuration', () => {
  it('should export corsOrigin as array usable by Socket.IO', () => {
    expect(Array.isArray(config.corsOrigin)).toBe(true);
    expect(config.corsOrigin.length).toBeGreaterThan(0);
  });

  it('should not contain wildcard entries', () => {
    for (const origin of config.corsOrigin) {
      expect(origin).not.toBe('*');
      expect(origin).not.toContain('*');
    }
  });

  it('should not contain credentials in origins', () => {
    for (const origin of config.corsOrigin) {
      expect(origin).not.toMatch(/https?:\/\/[^:]+:[^@]+@/);
    }
  });
});

describe('Production CORS Validation', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalCors = process.env.CORS_ORIGIN;
  const originalJwt = process.env.JWT_SECRET;
  const originalMongo = process.env.MONGO_URI;
  const originalDb = process.env.DATABASE_URL;
  const originalDemoPass = process.env.DEMO_ADMIN_PASS;

  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'a'.repeat(32);
    process.env.MONGO_URI = 'mongodb://localhost:27017/test';
    process.env.DATABASE_URL = 'postgresql://localhost:5432/test';
    process.env.DEMO_ADMIN_PASS = 'a'.repeat(16);
    delete process.env.CORS_ORIGIN;
    jest.resetModules();
  });

  afterAll(() => {
    process.env.NODE_ENV = originalEnv;
    if (originalCors) process.env.CORS_ORIGIN = originalCors;
    if (originalJwt) process.env.JWT_SECRET = originalJwt;
    if (originalMongo) process.env.MONGO_URI = originalMongo;
    if (originalDb) process.env.DATABASE_URL = originalDb;
    if (originalDemoPass) process.env.DEMO_ADMIN_PASS = originalDemoPass;
  });

  it('should throw if CORS_ORIGIN is missing in production', () => {
    expect(() => require('../src/config')).toThrow('CORS_ORIGIN is required in production');
  });

  it('should throw on HTTP origin in production', () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173';
    jest.resetModules();
    expect(() => require('../src/config')).toThrow('CORS_ORIGIN must use HTTPS in production');
  });

  it('should throw on wildcard origin in production', () => {
    process.env.CORS_ORIGIN = '*';
    jest.resetModules();
    expect(() => require('../src/config')).toThrow('CORS_ORIGIN must not contain wildcards');
  });

  it('should throw on origin with credentials', () => {
    process.env.CORS_ORIGIN = 'https://user:pass@example.com';
    jest.resetModules();
    expect(() => require('../src/config')).toThrow('CORS_ORIGIN must not contain embedded credentials');
  });

  it('should throw on origin with path', () => {
    process.env.CORS_ORIGIN = 'https://example.com/api';
    jest.resetModules();
    expect(() => require('../src/config')).toThrow('CORS_ORIGIN must not contain a path');
  });

  it('should throw on origin with query string', () => {
    process.env.CORS_ORIGIN = 'https://example.com?foo=bar';
    jest.resetModules();
    expect(() => require('../src/config')).toThrow('CORS_ORIGIN must not contain query parameters');
  });

  it('should throw on origin with fragment', () => {
    process.env.CORS_ORIGIN = 'https://example.com#section';
    jest.resetModules();
    expect(() => require('../src/config')).toThrow('CORS_ORIGIN must not contain a fragment');
  });

  it('should throw on malformed URL', () => {
    process.env.CORS_ORIGIN = 'not-a-url';
    jest.resetModules();
    expect(() => require('../src/config')).toThrow('CORS_ORIGIN contains invalid URL');
  });

  it('should throw on empty origin entry', () => {
    process.env.CORS_ORIGIN = 'https://example.com,';
    jest.resetModules();
    expect(() => require('../src/config')).toThrow('CORS_ORIGIN must not contain empty entries');
  });

  it('should accept multiple valid HTTPS origins with whitespace', () => {
    process.env.CORS_ORIGIN = '  https://example.com  ,  https://another.com  ';
    jest.resetModules();
    const cfg = require('../src/config');
    expect(cfg.corsOrigin).toEqual(['https://example.com', 'https://another.com']);
  });

  it('should normalize single origin with trailing slash to canonical origin', () => {
    process.env.CORS_ORIGIN = 'https://example.com/';
    jest.resetModules();
    const cfg = require('../src/config');
    expect(cfg.corsOrigin).toEqual(['https://example.com']);
  });

  it('should normalize multiple origins with trailing slashes and whitespace', () => {
    process.env.CORS_ORIGIN = '  https://example.com/  ,  https://another.com/  ';
    jest.resetModules();
    const cfg = require('../src/config');
    expect(cfg.corsOrigin).toEqual(['https://example.com', 'https://another.com']);
  });

  it('should preserve non-default port in canonical origin', () => {
    process.env.CORS_ORIGIN = 'https://example.com:8443/';
    jest.resetModules();
    const cfg = require('../src/config');
    expect(cfg.corsOrigin).toEqual(['https://example.com:8443']);
  });

  it('should normalize HTTPS origin with trailing slash to origin without trailing slash for Express CORS', async () => {
    process.env.CORS_ORIGIN = 'https://example.com/';
    jest.resetModules();
    const app = require('../src/app');
    const res = await request(app)
      .get('/health')
      .set('Origin', 'https://example.com'); // Browser sends Origin without trailing slash
    expect(res.statusCode).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('https://example.com');
  });

  it('should normalize HTTPS origin with trailing slash to origin without trailing slash for Socket.IO CORS', () => {
    process.env.CORS_ORIGIN = 'https://example.com/';
    jest.resetModules();
    const config = require('../src/config');
    expect(config.corsOrigin).toEqual(['https://example.com']);
    expect(config.corsOrigin).not.toContain('https://example.com/');
  });
});