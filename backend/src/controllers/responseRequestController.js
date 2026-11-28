const db = require('../db');
const crypto = require('crypto');
const logger = require('../utils/logger');
const { logAudit } = require('../utils/auditLogger');
const responseService = require('../services/responseService');

let socketIo = null;
try { socketIo = require('../services/rulesEngine').io; } catch (err) { logger.debug('Socket.io not available:', err.message); }

const VALID_ACTION_TYPES = [
    'block_login', 'quarantine_device', 'revoke_tokens', 
    'send_admin_notification', 'warn_user', 'notify_email', 
    'log_event', 'escalate', 'contain'
];

const VALID_TARGET_TYPES = ['user', 'device', 'ip', 'domain', 'url', 'hash'];

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

function parsePagination(query) {
    const page = Math.max(1, parseInt(query.page, 10) || DEFAULT_PAGE);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || DEFAULT_LIMIT));
    const skip = (page - 1) * limit;
    return { page, limit, skip };
}

exports.listResponseRequests = async (req, res, next) => {
    try {
        const { incidentId } = req.query;
        const { page, limit, skip } = parsePagination(req.query);
        
        let requests = [];
        let total = 0;

        try {
            const whereClauses = [];
            const params = [];
            let paramIndex = 1;

            if (incidentId) {
                whereClauses.push(`incident_id = $${paramIndex++}`);
                params.push(incidentId);
            }

            const whereClause = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
            
            const countResult = await db.query(
                `SELECT COUNT(*) FROM response_requests ${whereClause}`,
                params
            );
            total = parseInt(countResult.rows[0].count, 10);

            params.push(limit, skip);
            const result = await db.query(
                `SELECT * FROM response_requests ${whereClause} ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
                params
            );
            requests = result.rows.map(r => ({
                ...r,
                parameters: typeof r.parameters === 'string' ? JSON.parse(r.parameters) : r.parameters,
                execution_result: typeof r.execution_result === 'string' ? JSON.parse(r.execution_result) : r.execution_result
            }));
        } catch (err) {
            logger.warn('Response requests database unavailable', err.message);
        }

        res.json({
            success: true,
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            data: requests
        });
    } catch (error) {
        next(error);
    }
};

exports.getResponseRequest = async (req, res, next) => {
    try {
        const { id } = req.params;
        let request = null;

        try {
            const result = await db.query('SELECT * FROM response_requests WHERE id = $1', [id]);
            if (result.rows.length > 0) {
                request = result.rows[0];
                request.parameters = typeof request.parameters === 'string' ? JSON.parse(request.parameters) : request.parameters;
                request.execution_result = typeof request.execution_result === 'string' ? JSON.parse(request.execution_result) : request.execution_result;
            }
        } catch (err) {
            logger.warn('Response requests database unavailable', err.message);
        }

        if (!request) {
            return res.status(404).json({ success: false, error: 'Response request not found' });
        }

        res.json({ success: true, data: request });
    } catch (error) {
        next(error);
    }
};

exports.createResponseRequest = async (req, res, next) => {
    try {
        const { 
            incidentId, playbookExecutionId, actionType, targetIdentifier, 
            targetType, reason, parameters 
        } = req.body;

        if (!incidentId) {
            return res.status(400).json({ success: false, error: 'incidentId is required' });
        }
        if (!actionType || !VALID_ACTION_TYPES.includes(actionType)) {
            return res.status(400).json({ 
                success: false, 
                error: `Invalid actionType. Must be one of: ${VALID_ACTION_TYPES.join(', ')}` 
            });
        }
        if (!targetIdentifier) {
            return res.status(400).json({ success: false, error: 'targetIdentifier is required' });
        }
        if (!targetType || !VALID_TARGET_TYPES.includes(targetType)) {
            return res.status(400).json({ 
                success: false, 
                error: `Invalid targetType. Must be one of: ${VALID_TARGET_TYPES.join(', ')}` 
            });
        }
        if (!reason || typeof reason !== 'string') {
            return res.status(400).json({ success: false, error: 'reason is required' });
        }

        const requestId = crypto.randomUUID();
        const requestedBy = req.user?.email || req.user?.userId || 'system';
        const now = new Date().toISOString();
        const isDryRun = responseService.dryRun;

        let request = null;
        try {
            const result = await db.query(`
                INSERT INTO response_requests (id, incident_id, playbook_execution_id, requested_by, action_type, target_identifier, target_type, reason, parameters, status, is_dry_run, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12)
                RETURNING *
            `, [requestId, incidentId, playbookExecutionId || null, requestedBy, actionType, targetIdentifier, targetType, reason, JSON.stringify(parameters || {}), 'pending', isDryRun, now]);
            request = result.rows[0];
            request.parameters = typeof request.parameters === 'string' ? JSON.parse(request.parameters) : request.parameters;
        } catch (dbError) {
            logger.warn('Response requests database unavailable', dbError.message);
            return res.status(503).json({ success: false, error: 'Request tracking unavailable' });
        }

        logAudit('RESPONSE_REQUEST_CREATED', 'SUCCESS', requestedBy, { 
            requestId, incidentId, actionType, targetIdentifier, targetType, isDryRun 
        });

        if (socketIo) {
            socketIo.emit('response:request_created', { requestId, incidentId, request });
        }

        res.status(201).json({ success: true, data: request });
    } catch (error) {
        next(error);
    }
};

exports.approveResponseRequest = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { reviewNotes } = req.body;

        const reviewer = req.user?.email || req.user?.userId || 'system';
        const now = new Date().toISOString();

        let request = null;
        try {
            const result = await db.query('SELECT * FROM response_requests WHERE id = $1', [id]);
            if (result.rows.length > 0) {
                request = result.rows[0];
            }
        } catch (dbError) {
            logger.warn('Response requests database unavailable', dbError.message);
        }

        if (!request) {
            return res.status(404).json({ success: false, error: 'Response request not found' });
        }

        if (request.status !== 'pending') {
            return res.status(400).json({ success: false, error: `Request is ${request.status}, cannot approve` });
        }

        const isDryRun = request.is_dry_run;
        let executionResult = null;
        let newStatus = 'approved';

        if (!isDryRun) {
            try {
                const payload = { 
                    ...request.parameters, 
                    userId: request.target_type === 'user' ? request.target_identifier : undefined,
                    deviceId: request.target_type === 'device' ? request.target_identifier : undefined,
                    incidentId: request.incident_id,
                    reason: request.reason
                };
                executionResult = await responseService.executeAction(request.action_type, payload, false);
                newStatus = 'executed';
            } catch (actionError) {
                logger.error('Response action execution failed', actionError);
                executionResult = { error: actionError.message };
                newStatus = 'failed';
            }
        } else {
            executionResult = { simulated: true, action: request.action_type, target: request.target_identifier };
        }

        try {
            await db.query(`
                UPDATE response_requests 
                SET status = $2, reviewed_by = $3, reviewed_at = $4, review_notes = $5, 
                    executed_at = $6, execution_result = $7, updated_at = $6
                WHERE id = $1
            `, [id, newStatus, reviewer, now, reviewNotes || '', newStatus === 'executed' || newStatus === 'failed' ? now : null, JSON.stringify(executionResult)]);
        } catch (dbError) {
            logger.warn('Response requests database unavailable', dbError.message);
        }

        request.status = newStatus;
        request.reviewed_by = reviewer;
        request.reviewed_at = now;
        request.review_notes = reviewNotes;
        request.executed_at = newStatus === 'executed' || newStatus === 'failed' ? now : null;
        request.execution_result = executionResult;

        logAudit('RESPONSE_REQUEST_APPROVED', 'SUCCESS', reviewer, { 
            requestId: id, incidentId: request.incident_id, newStatus, isDryRun 
        });

        if (socketIo) {
            socketIo.emit('response:request_approved', { requestId: id, request, reviewer, newStatus });
        }

        res.json({ success: true, data: request });
    } catch (error) {
        next(error);
    }
};

exports.rejectResponseRequest = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { reviewNotes } = req.body;

        const reviewer = req.user?.email || req.user?.userId || 'system';
        const now = new Date().toISOString();

        let request = null;
        try {
            const result = await db.query('SELECT * FROM response_requests WHERE id = $1', [id]);
            if (result.rows.length > 0) {
                request = result.rows[0];
            }
        } catch (dbError) {
            logger.warn('Response requests database unavailable', dbError.message);
        }

        if (!request) {
            return res.status(404).json({ success: false, error: 'Response request not found' });
        }

        if (request.status !== 'pending') {
            return res.status(400).json({ success: false, error: `Request is ${request.status}, cannot reject` });
        }

        try {
            await db.query(`
                UPDATE response_requests 
                SET status = 'rejected', reviewed_by = $2, reviewed_at = $3, review_notes = $4, updated_at = $3
                WHERE id = $1
            `, [id, reviewer, now, reviewNotes || '']);
        } catch (dbError) {
            logger.warn('Response requests database unavailable', dbError.message);
        }

        request.status = 'rejected';
        request.reviewed_by = reviewer;
        request.reviewed_at = now;
        request.review_notes = reviewNotes;

        logAudit('RESPONSE_REQUEST_REJECTED', 'SUCCESS', reviewer, { 
            requestId: id, incidentId: request.incident_id 
        });

        if (socketIo) {
            socketIo.emit('response:request_rejected', { requestId: id, request, reviewer });
        }

        res.json({ success: true, data: request });
    } catch (error) {
        next(error);
    }
};

exports.executeResponseRequest = async (req, res, next) => {
    try {
        const { id } = req.params;

        const executor = req.user?.email || req.user?.userId || 'system';
        const now = new Date().toISOString();

        let request = null;
        try {
            const result = await db.query('SELECT * FROM response_requests WHERE id = $1', [id]);
            if (result.rows.length > 0) {
                request = result.rows[0];
            }
        } catch (dbError) {
            logger.warn('Response requests database unavailable', dbError.message);
        }

        if (!request) {
            return res.status(404).json({ success: false, error: 'Response request not found' });
        }

        if (!['approved', 'pending'].includes(request.status)) {
            return res.status(400).json({ success: false, error: `Request is ${request.status}, cannot execute` });
        }

        const isDryRun = request.is_dry_run;
        let executionResult = null;
        let newStatus = 'executed';

        try {
            const payload = { 
                ...request.parameters, 
                userId: request.target_type === 'user' ? request.target_identifier : undefined,
                deviceId: request.target_type === 'device' ? request.target_identifier : undefined,
                incidentId: request.incident_id,
                reason: request.reason
            };
            executionResult = await responseService.executeAction(request.action_type, payload, false);
        } catch (actionError) {
            logger.error('Response action execution failed', actionError);
            executionResult = { error: actionError.message };
            newStatus = 'failed';
        }

        try {
            await db.query(`
                UPDATE response_requests 
                SET status = $2, executed_at = $3, execution_result = $4, updated_at = $3
                WHERE id = $1
            `, [id, newStatus, now, JSON.stringify(executionResult)]);
        } catch (dbError) {
            logger.warn('Response requests database unavailable', dbError.message);
        }

        request.status = newStatus;
        request.executed_at = now;
        request.execution_result = executionResult;

        logAudit('RESPONSE_REQUEST_EXECUTED', 'SUCCESS', executor, { 
            requestId: id, incidentId: request.incident_id, executionResult, isDryRun 
        });

        if (socketIo) {
            socketIo.emit('response:request_executed', { requestId: id, request, executor, executionResult });
        }

        res.json({ success: true, data: request });
    } catch (error) {
        next(error);
    }
};

exports.getResponseActionTypes = async (req, res, next) => {
    try {
        res.json({ success: true, data: VALID_ACTION_TYPES });
    } catch (error) {
        next(error);
    }
};

exports.getResponseTargetTypes = async (req, res, next) => {
    try {
        res.json({ success: true, data: VALID_TARGET_TYPES });
    } catch (error) {
        next(error);
    }
};