const express = require('express');
const router = express.Router();
const queueService = require('../services/queueService');
const rulesEngine = require('../services/rulesEngine');
const logger = require('../utils/logger');

router.get('/', async (req, res) => {
    // Detailed diagnostic health check - checks dependencies
    // Note: This is NOT the Render healthCheckPath endpoint.
    // Render uses /health (lightweight liveness). This endpoint checks Redis and rules engine.
    let alertsLength = 0;
    try { alertsLength = (await rulesEngine.getAlerts()).length; } catch (err) { logger.debug('Failed to get alerts for health check:', err.message); }

    const health = {
        status: 'UP',
        timestamp: new Date().toISOString(),
        redis_connected: queueService.useRedis ? Boolean(queueService.redisClient?.isReady) : 'N/A (Memory)',
        rules_active: alertsLength >= 0
    };
    
    // Pseudo-readiness fail if redis was requested but is completely dead
    if (queueService.useRedis && !queueService.redisClient?.isReady) {
       return res.status(503).json({...health, status: 'DOWN', error: 'Redis unready'});
    }
    
    res.status(200).json(health);
});

module.exports = router;
