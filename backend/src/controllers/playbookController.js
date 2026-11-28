const db = require('../db');
const crypto = require('crypto');
const logger = require('../utils/logger');
const { logAudit } = require('../utils/auditLogger');
const responseService = require('../services/responseService');

let socketIo = null;
try { socketIo = require('../services/rulesEngine').io; } catch (err) { logger.debug('Socket.io not available:', err.message); }

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

function parsePagination(query) {
    const page = Math.max(1, parseInt(query.page, 10) || DEFAULT_PAGE);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || DEFAULT_LIMIT));
    const skip = (page - 1) * limit;
    return { page, limit, skip };
}

function validatePlaybook(data) {
    const errors = [];
    if (!data.name || data.name.trim().length === 0) errors.push('name is required');
    if (!data.steps || !Array.isArray(data.steps) || data.steps.length === 0) errors.push('steps array is required and must not be empty');
    if (data.risk_level && !['low', 'medium', 'high', 'critical'].includes(data.risk_level)) errors.push('risk_level must be one of: low, medium, high, critical');
    if (data.execution_mode && !['manual', 'semi_auto', 'auto'].includes(data.execution_mode)) errors.push('execution_mode must be one of: manual, semi_auto, auto');
    return errors;
}

exports.listPlaybooks = async (req, res, next) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);
        const { category, is_active } = req.query;
        
        let playbooks = [];
        let total = 0;

        try {
            const whereClauses = [];
            const params = [];
            let paramIndex = 1;

            if (category) {
                whereClauses.push(`category = $${paramIndex++}`);
                params.push(category);
            }
            if (is_active !== undefined) {
                whereClauses.push(`is_active = $${paramIndex++}`);
                params.push(is_active === 'true');
            }

            const whereClause = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
            
            const countResult = await db.query(
                `SELECT COUNT(*) FROM response_playbooks ${whereClause}`,
                params
            );
            total = parseInt(countResult.rows[0].count, 10);

            params.push(limit, skip);
            const result = await db.query(
                `SELECT * FROM response_playbooks ${whereClause} ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
                params
            );
            playbooks = result.rows.map(p => ({
                ...p,
                steps: typeof p.steps === 'string' ? JSON.parse(p.steps) : p.steps,
                trigger_conditions: typeof p.trigger_conditions === 'string' ? JSON.parse(p.trigger_conditions) : p.trigger_conditions
            }));
        } catch (err) {
            logger.warn('Playbooks database unavailable', err.message);
        }

        res.json({
            success: true,
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            data: playbooks
        });
    } catch (error) {
        next(error);
    }
};

exports.getPlaybook = async (req, res, next) => {
    try {
        const { id } = req.params;
        let playbook = null;

        try {
            const result = await db.query('SELECT * FROM response_playbooks WHERE id = $1', [id]);
            if (result.rows.length > 0) {
                playbook = result.rows[0];
                playbook.steps = typeof playbook.steps === 'string' ? JSON.parse(playbook.steps) : playbook.steps;
                playbook.trigger_conditions = typeof playbook.trigger_conditions === 'string' ? JSON.parse(playbook.trigger_conditions) : playbook.trigger_conditions;
            }
        } catch (err) {
            logger.warn('Playbooks database unavailable', err.message);
        }

        if (!playbook) {
            return res.status(404).json({ success: false, error: 'Playbook not found' });
        }

        res.json({ success: true, data: playbook });
    } catch (error) {
        next(error);
    }
};

exports.createPlaybook = async (req, res, next) => {
    try {
        const errors = validatePlaybook(req.body);
        if (errors.length > 0) {
            return res.status(400).json({ success: false, error: errors.join(', ') });
        }

        const {
            name, description, category, trigger_conditions,
            applicable_alert_types, applicable_severities, required_permissions,
            steps, risk_level, execution_mode, is_active
        } = req.body;

        const playbookId = crypto.randomUUID();
        const createdBy = req.user?.email || req.user?.userId || 'system';
        const now = new Date().toISOString();

        let playbook = null;
        try {
            const result = await db.query(`
                INSERT INTO response_playbooks (id, name, description, category, trigger_conditions, applicable_alert_types, applicable_severities, required_permissions, steps, risk_level, execution_mode, is_active, created_by, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $14)
                RETURNING *
            `, [playbookId, name, description || '', category || 'custom', JSON.stringify(trigger_conditions || {}), applicable_alert_types || [], applicable_severities || [], required_permissions || [], JSON.stringify(steps), risk_level || 'medium', execution_mode || 'manual', is_active !== false, createdBy, now]);
            playbook = result.rows[0];
            playbook.steps = typeof playbook.steps === 'string' ? JSON.parse(playbook.steps) : playbook.steps;
            playbook.trigger_conditions = typeof playbook.trigger_conditions === 'string' ? JSON.parse(playbook.trigger_conditions) : playbook.trigger_conditions;
        } catch (dbError) {
            logger.warn('Playbooks database unavailable', dbError.message);
            return res.status(503).json({ success: false, error: 'Playbook storage unavailable' });
        }

        logAudit('PLAYBOOK_CREATED', 'SUCCESS', createdBy, { playbookId, name });

        if (socketIo) {
            socketIo.emit('playbook:created', playbook);
        }

        res.status(201).json({ success: true, data: playbook });
    } catch (error) {
        next(error);
    }
};

exports.updatePlaybook = async (req, res, next) => {
    try {
        const { id } = req.params;
        const updates = req.body;

        const errors = validatePlaybook({ ...req.body, name: updates.name || 'temp', steps: updates.steps || [{}] });
        if (errors.length > 0) {
            return res.status(400).json({ success: false, error: errors.join(', ') });
        }

        const allowedFields = [
            'name', 'description', 'category', 'trigger_conditions',
            'applicable_alert_types', 'applicable_severities', 'required_permissions',
            'steps', 'risk_level', 'execution_mode', 'is_active'
        ];

        const filteredUpdates = {};
        for (const key of allowedFields) {
            if (updates[key] !== undefined) {
                if (['trigger_conditions', 'steps'].includes(key)) {
                    filteredUpdates[key] = JSON.stringify(updates[key]);
                } else {
                    filteredUpdates[key] = updates[key];
                }
            }
        }
        filteredUpdates.updated_at = new Date().toISOString();

        if (Object.keys(filteredUpdates).length === 0) {
            return res.status(400).json({ success: false, error: 'No valid fields to update' });
        }

        let playbook = null;
        try {
            const setClause = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
            const values = [id, ...Object.values(filteredUpdates)];
            
            const result = await db.query(
                `UPDATE response_playbooks SET ${setClause} WHERE id = $1 RETURNING *`,
                values
            );
            if (result.rows.length > 0) {
                playbook = result.rows[0];
                playbook.steps = typeof playbook.steps === 'string' ? JSON.parse(playbook.steps) : playbook.steps;
                playbook.trigger_conditions = typeof playbook.trigger_conditions === 'string' ? JSON.parse(playbook.trigger_conditions) : playbook.trigger_conditions;
            }
        } catch (dbError) {
            logger.warn('Playbooks database unavailable', dbError.message);
        }

        if (!playbook) {
            return res.status(404).json({ success: false, error: 'Playbook not found' });
        }

        logAudit('PLAYBOOK_UPDATED', 'SUCCESS', req.user?.email || 'system', { playbookId: id });

        if (socketIo) {
            socketIo.emit('playbook:updated', playbook);
        }

        res.json({ success: true, data: playbook });
    } catch (error) {
        next(error);
    }
};

exports.deletePlaybook = async (req, res, next) => {
    try {
        const { id } = req.params;

        let deleted = false;
        try {
            const result = await db.query('DELETE FROM response_playbooks WHERE id = $1', [id]);
            deleted = result.rowCount > 0;
        } catch (dbError) {
            logger.warn('Playbooks database unavailable', dbError.message);
        }

        if (!deleted) {
            return res.status(404).json({ success: false, error: 'Playbook not found' });
        }

        logAudit('PLAYBOOK_DELETED', 'SUCCESS', req.user?.email || 'system', { playbookId: id });

        if (socketIo) {
            socketIo.emit('playbook:deleted', { playbookId: id });
        }

        res.json({ success: true, message: 'Playbook deleted' });
    } catch (error) {
        next(error);
    }
};

exports.startPlaybookExecution = async (req, res, next) => {
    try {
        const { playbookId } = req.params;
        const { incidentId } = req.body;

        if (!incidentId) {
            return res.status(400).json({ success: false, error: 'incidentId is required' });
        }

        let playbook = null;
        try {
            const result = await db.query('SELECT * FROM response_playbooks WHERE id = $1 AND is_active = true', [playbookId]);
            if (result.rows.length > 0) {
                playbook = result.rows[0];
                playbook.steps = typeof playbook.steps === 'string' ? JSON.parse(playbook.steps) : playbook.steps;
            }
        } catch (dbError) {
            logger.warn('Playbooks database unavailable', dbError.message);
        }

        if (!playbook) {
            return res.status(404).json({ success: false, error: 'Playbook not found or inactive' });
        }

        const executionId = crypto.randomUUID();
        const executedBy = req.user?.email || req.user?.userId || 'system';
        const now = new Date().toISOString();
        const isDryRun = responseService.dryRun;

        let execution = null;
        try {
            const result = await db.query(`
                INSERT INTO playbook_executions (id, playbook_id, incident_id, executed_by, status, current_step, step_results, started_at, is_dry_run)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                RETURNING *
            `, [executionId, playbookId, incidentId, executedBy, 'in_progress', 0, JSON.stringify([]), now, isDryRun]);
            execution = result.rows[0];
        } catch (dbError) {
            logger.warn('Playbook executions database unavailable', dbError.message);
            return res.status(503).json({ success: false, error: 'Execution tracking unavailable' });
        }

        logAudit('PLAYBOOK_EXECUTION_STARTED', 'SUCCESS', executedBy, { 
            executionId, playbookId, incidentId, isDryRun 
        });

        if (socketIo) {
            socketIo.emit('playbook:execution_started', { executionId, playbookId, incidentId, executedBy, isDryRun });
        }

        res.status(201).json({ success: true, data: execution });
    } catch (error) {
        next(error);
    }
};

exports.executePlaybookStep = async (req, res, next) => {
    try {
        const { executionId } = req.params;
        const { stepIndex, stepResult } = req.body;

        if (stepIndex === undefined) {
            return res.status(400).json({ success: false, error: 'stepIndex is required' });
        }

        let execution = null;
        try {
            const result = await db.query('SELECT * FROM playbook_executions WHERE id = $1', [executionId]);
            if (result.rows.length > 0) {
                execution = result.rows[0];
            }
        } catch (dbError) {
            logger.warn('Playbook executions database unavailable', dbError.message);
        }

        if (!execution) {
            return res.status(404).json({ success: false, error: 'Execution not found' });
        }

        if (execution.status !== 'in_progress') {
            return res.status(400).json({ success: false, error: `Execution is ${execution.status}, cannot execute step` });
        }

        let playbook = null;
        try {
            const result = await db.query('SELECT * FROM response_playbooks WHERE id = $1', [execution.playbook_id]);
            if (result.rows.length > 0) {
                playbook = result.rows[0];
                playbook.steps = typeof playbook.steps === 'string' ? JSON.parse(playbook.steps) : playbook.steps;
            }
        } catch (dbError) {
            logger.warn('Playbooks database unavailable', dbError.message);
        }

        if (!playbook || stepIndex >= playbook.steps.length) {
            return res.status(400).json({ success: false, error: 'Invalid step index' });
        }

        const step = playbook.steps[stepIndex];
        const isDryRun = execution.is_dry_run;
        let stepOutput = { stepIndex, step, status: 'completed', result: stepResult, timestamp: new Date().toISOString(), isDryRun };

        if (!isDryRun && step.action) {
            try {
                const payload = { ...step.parameters, incidentId: execution.incident_id };
                const actionResult = await responseService.executeAction(step.action, payload, false);
                stepOutput.actionResult = actionResult;
            } catch (actionError) {
                stepOutput.status = 'failed';
                stepOutput.error = actionError.message;
            }
        }

        const stepResults = typeof execution.step_results === 'string' ? JSON.parse(execution.step_results) : (execution.step_results || []);
        stepResults[stepIndex] = stepOutput;

        const newStatus = stepIndex >= playbook.steps.length - 1 ? 'completed' : 'in_progress';
        const completedAt = newStatus === 'completed' ? new Date().toISOString() : null;

        try {
            await db.query(`
                UPDATE playbook_executions 
                SET current_step = $2, step_results = $3, status = $4, completed_at = $5, updated_at = $5
                WHERE id = $1
            `, [executionId, Math.max(execution.current_step, stepIndex + 1), JSON.stringify(stepResults), newStatus, completedAt || new Date().toISOString()]);
        } catch (dbError) {
            logger.warn('Playbook executions database unavailable', dbError.message);
        }

        logAudit('PLAYBOOK_STEP_EXECUTED', 'SUCCESS', req.user?.email || 'system', { 
            executionId, stepIndex, stepOutput, isDryRun 
        });

        if (socketIo) {
            socketIo.emit('playbook:step_executed', { executionId, stepIndex, stepOutput, newStatus });
        }

        res.json({ success: true, data: { executionId, stepIndex, stepOutput, status: newStatus } });
    } catch (error) {
        next(error);
    }
};

exports.getPlaybookExecution = async (req, res, next) => {
    try {
        const { id } = req.params;
        let execution = null;

        try {
            const result = await db.query('SELECT * FROM playbook_executions WHERE id = $1', [id]);
            if (result.rows.length > 0) {
                execution = result.rows[0];
                execution.step_results = typeof execution.step_results === 'string' ? JSON.parse(execution.step_results) : execution.step_results;
            }
        } catch (err) {
            logger.warn('Playbook executions database unavailable', err.message);
        }

        if (!execution) {
            return res.status(404).json({ success: false, error: 'Execution not found' });
        }

        res.json({ success: true, data: execution });
    } catch (error) {
        next(error);
    }
};

exports.listPlaybookExecutions = async (req, res, next) => {
    try {
        const { incidentId } = req.query;
        const { page, limit, skip } = parsePagination(req.query);
        
        let executions = [];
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
                `SELECT COUNT(*) FROM playbook_executions ${whereClause}`,
                params
            );
            total = parseInt(countResult.rows[0].count, 10);

            params.push(limit, skip);
            const result = await db.query(
                `SELECT * FROM playbook_executions ${whereClause} ORDER BY started_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
                params
            );
            executions = result.rows.map(e => ({
                ...e,
                step_results: typeof e.step_results === 'string' ? JSON.parse(e.step_results) : e.step_results
            }));
        } catch (err) {
            logger.warn('Playbook executions database unavailable', err.message);
        }

        res.json({
            success: true,
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            data: executions
        });
    } catch (error) {
        next(error);
    }
};

exports.getPlaybookCategories = async (req, res, next) => {
    try {
        const categories = ['phishing', 'malware', 'suspicious_login', 'compromised_endpoint', 'malicious_ip', 'suspicious_domain', 'custom'];
        res.json({ success: true, data: categories });
    } catch (error) {
        next(error);
    }
};