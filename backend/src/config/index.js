require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required in production');
}

if (isProduction && process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

if (isProduction && !process.env.MONGO_URI) {
  throw new Error('MONGO_URI is required in production');
}

if (isProduction && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required in production');
}

if (isProduction && !process.env.DEMO_ADMIN_PASS) {
  throw new Error('DEMO_ADMIN_PASS is required in production');
}

if (isProduction && process.env.DEMO_ADMIN_PASS && process.env.DEMO_ADMIN_PASS.length < 16) {
  throw new Error('DEMO_ADMIN_PASS must be at least 16 characters in production');
}

if (isProduction && !process.env.CORS_ORIGIN) {
  throw new Error('CORS_ORIGIN is required in production');
}

// Parse and normalize CORS_ORIGIN once at startup
function parseAndValidateCorsOrigin(corsOrigin, isProd) {
  if (!corsOrigin) {
    return isProd ? [] : ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:3000'];
  }
  const rawOrigins = corsOrigin.split(',').map(o => o.trim());
  // Check for empty entries before filtering
  if (rawOrigins.some(o => o.length === 0)) {
    throw new Error('CORS_ORIGIN must not contain empty entries');
  }
  const origins = rawOrigins.filter(o => o.length > 0);
  if (origins.length === 0) {
    throw new Error('CORS_ORIGIN must contain at least one valid origin');
  }
  const normalizedOrigins = [];
  for (const origin of origins) {
    // Check for wildcards before URL parsing (since * is not a valid URL)
    if (origin === '*' || origin.includes('*')) {
      throw new Error('CORS_ORIGIN must not contain wildcards');
    }
    try {
      const url = new URL(origin);
      if (isProd) {
        if (url.protocol !== 'https:') {
          throw new Error('CORS_ORIGIN must use HTTPS in production');
        }
      }
      if (url.username || url.password) {
        throw new Error('CORS_ORIGIN must not contain embedded credentials');
      }
      if (url.pathname !== '/' && url.pathname !== '') {
        throw new Error('CORS_ORIGIN must not contain a path');
      }
      if (url.search !== '') {
        throw new Error('CORS_ORIGIN must not contain query parameters');
      }
      if (url.hash !== '') {
        throw new Error('CORS_ORIGIN must not contain a fragment');
      }
      // Normalize to canonical origin (protocol + hostname + port, no trailing slash)
      normalizedOrigins.push(url.origin);
    } catch (e) {
      if (e.message.includes('CORS_ORIGIN')) throw e;
      throw new Error(`CORS_ORIGIN contains invalid URL: ${origin}`);
    }
  }
  return normalizedOrigins;
}

const corsOrigins = parseAndValidateCorsOrigin(process.env.CORS_ORIGIN, isProduction);

module.exports = {
  port: process.env.PORT || 4000,
  env: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || (isProduction ? undefined : 'super-secret-default-key-change-in-prod'),
  vtApiKey: process.env.VT_API_KEY || '',
  redisUrl: process.env.REDIS_URL || 'redis://redis:6379',
  useRedis: process.env.USE_REDIS === 'true',
  mongoUri: process.env.MONGO_URI || (isProduction ? undefined : 'mongodb://mongodb:27017/sentinelsoc'),
  corsOrigin: corsOrigins,
  corsOriginRaw: process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174,http://localhost:3000',
  demoMode: process.env.DEMO_MODE === 'true'
};
