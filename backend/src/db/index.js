const { Pool } = require('pg');
const fs = require('fs/promises');
const path = require('path');
const logger = require('../utils/logger');

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl && process.env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL is required in production');
}

// Expecting DATABASE_URL in environment, falling back only in development
// In production, enable TLS certificate verification (rejectUnauthorized: true).
// In development, SSL is disabled for local PostgreSQL compatibility.
// Do not set rejectUnauthorized: false in production as it disables certificate verification.
const pool = new Pool({
    connectionString: databaseUrl || 'postgresql://socadmin:socpassword@localhost:5432/sentinelsoc',
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : false,
    max: 5,
    connectionTimeoutMillis: 5000,
});

pool.on('error', (err, _client) => {
    logger.error('Unexpected error on idle Postgres client', { error: err.message });
});

pool.on('connect', (_client) => {
    // Basic connection tracking if needed
});

module.exports = {
    query: (text, params) => pool.query(text, params),
    getClient: () => pool.connect(),
    initSchema: async () => {
        const schemaPath = path.join(__dirname, 'init.sql');
        const schemaSql = await fs.readFile(schemaPath, 'utf8');
        await pool.query(schemaSql);
        logger.info('Postgres schema initialized.');
    },
    pool,
};
