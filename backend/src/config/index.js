require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required in production');
}

if (isProduction && !process.env.MONGO_URI) {
  throw new Error('MONGO_URI is required in production');
}

module.exports = {
  port: process.env.PORT || 4000,
  env: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || (isProduction ? undefined : 'super-secret-default-key-change-in-prod'),
  vtApiKey: process.env.VT_API_KEY || '',
  redisUrl: process.env.REDIS_URL || 'redis://redis:6379',
  useRedis: process.env.USE_REDIS === 'true',
  mongoUri: process.env.MONGO_URI || (isProduction ? undefined : 'mongodb://mongodb:27017/sentinelsoc'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174,http://localhost:3000',
  demoMode: process.env.DEMO_MODE === 'true'
};
