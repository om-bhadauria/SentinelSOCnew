/**
 * alertController.js - Serves generated alerts
 */
const db = require('../db');
const crypto = require('crypto');
const logger = require('../utils/logger');
const memoryAlerts = [];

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

function buildFilter(query) {
    const filter = {};
    if (query.status) filter.status = query.status;
    if (query.severity) filter.severity = query.severity;
    if (query.type) filter.type = query.type;
    if (query.user) filter.target_user = query.user;
    if (query.from || query.to) {
        filter.created_at = {};
        if (query.from) filter.created_at.$gte = query.from;
        if (query.to) filter.created_at.$lte = query.to;
    }
    if (query.search) {
        filter.$or = [
            { id: { $regex: query.search, $options: 'i' } },
            { title: { $regex: query.search, $options: 'i' } },
            { target_user: { $regex: query.search, $options: 'i' } },
            { source_ip: { $regex: query.search, $options: 'i' } },
        ];
    }
    return filter;
}

exports.getAlerts = async (req, res, next) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);
        const filter = buildFilter(req.query);
        
        let alerts = [];
        let total = 0;

        try {
            // Build WHERE clause from filter
            const whereClauses = [];
            const params = [];
            let paramIndex = 1;

            if (filter.status) {
                whereClauses.push(`status = $${paramIndex++}`);
                params.push(filter.status);
            }
            if (filter.severity) {
                whereClauses.push(`severity = $${paramIndex++}`);
                params.push(filter.severity);
            }
            if (filter.type) {
                whereClauses.push(`type = $${paramIndex++}`);
                params.push(filter.type);
            }
            if (filter.target_user) {
                whereClauses.push(`target_user = $${paramIndex++}`);
                params.push(filter.target_user);
            }
            if (filter.created_at) {
                if (filter.created_at.$gte) {
                    whereClauses.push(`created_at >= $${paramIndex++}`);
                    params.push(filter.created_at.$gte);
                }
                if (filter.created_at.$lte) {
                    whereClauses.push(`created_at <= $${paramIndex++}`);
                    params.push(filter.created_at.$lte);
                }
            }
            if (filter.$or) {
                for (const cond of filter.$or) {
                    const key = Object.keys(cond)[0];
                    const regex = cond[key].$regex;
                    whereClauses.push(`${key} ~* $${paramIndex++}`);
                    params.push(regex);
                }
            }

            const whereClause = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
            
            const countResult = await db.query(
                `SELECT COUNT(*) FROM alerts ${whereClause}`,
                params
            );
            total = parseInt(countResult.rows[0].count, 10);

            params.push(limit, skip);
            const result = await db.query(
                `SELECT * FROM alerts ${whereClause} ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
                params
            );
            alerts = result.rows;
        } catch (err) {
            logger.warn('Alert database unavailable; serving in-memory alerts.', err.message);
            let filtered = [...memoryAlerts];
            
            // Apply same filters to in-memory alerts
            if (filter.status) filtered = filtered.filter(a => a.status === filter.status);
            if (filter.severity) filtered = filtered.filter(a => a.severity === filter.severity);
            if (filter.type) filtered = filtered.filter(a => a.type === filter.type);
            if (filter.target_user) filtered = filtered.filter(a => a.target_user === filter.target_user);
            if (filter.created_at) {
                if (filter.created_at.$gte) filtered = filtered.filter(a => new Date(a.created_at) >= new Date(filter.created_at.$gte));
                if (filter.created_at.$lte) filtered = filtered.filter(a => new Date(a.created_at) <= new Date(filter.created_at.$lte));
            }
            if (filter.$or) {
                filtered = filtered.filter(a => 
                    filter.$or.some(cond => {
                        const key = Object.keys(cond)[0];
                        const regex = new RegExp(cond[key].$regex, cond[key].$options || 'i');
                        return regex.test(a[key] || '');
                    })
                );
            }
            
            total = filtered.length;
            alerts = filtered.slice(skip, skip + limit);
        }

        res.status(200).json({
            success: true,
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            data: alerts
        });
    } catch (err) {
        next(err);
    }
};

exports.getAlert = async (req, res, next) => {
    try {
        const { id } = req.params;
        let alert = null;

        try {
            const result = await db.query('SELECT * FROM alerts WHERE id = $1', [id]);
            if (result.rows.length > 0) {
                alert = result.rows[0];
            }
        } catch (err) {
            logger.warn('Alert database unavailable; checking in-memory alerts.', err.message);
            alert = memoryAlerts.find(a => a.id === id);
        }

        if (!alert) {
            return res.status(404).json({ success: false, error: 'Alert not found' });
        }

        res.json({ success: true, data: alert });
    } catch (err) {
        next(err);
    }
};

exports.createAlert = async (req, res, next) => {
    try {
        const { type, severity, title, description, source_ip, target_user, system } = req.body;
        
        if (!type || !severity || !title) {
            return res.status(400).json({ success: false, error: 'type, severity, and title are required' });
        }

        const alertId = crypto.randomUUID();
        const now = new Date().toISOString();
        
        let alert;
        try {
            const result = await db.query(`
                INSERT INTO alerts (id, type, severity, title, description, source_ip, target_user, system, status, created_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', $9)
                RETURNING *
            `, [alertId, type, severity, title, description, source_ip, target_user, system, now]);
            alert = result.rows[0];
        } catch (dbError) {
            logger.warn('Alert database unavailable; storing alert in memory.', dbError.message);
            alert = {
                id: alertId,
                type,
                severity,
                title,
                description,
                source_ip,
                target_user,
                system,
                status: 'active',
                created_at: now
            };
            memoryAlerts.unshift(alert);
        }

        logger.info(`Alert created: ${alertId}`);

        if (socketIo) {
            socketIo.emit('alert:created', alert);
        }

        res.status(201).json({
            success: true,
            data: alert
        });
    } catch (err) {
        next(err);
    }
};

exports.acknowledgeAlert = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { acknowledgedBy } = req.body;
        
        if (!acknowledgedBy) {
            return res.status(400).json({ success: false, error: 'acknowledgedBy is required' });
        }

        let alert = null;
        try {
            const result = await db.query(`
                UPDATE alerts 
                SET status = 'acknowledged', acknowledged_by = $1, acknowledged_at = $2
                WHERE id = $3 AND status = 'active'
                RETURNING *
            `, [acknowledgedBy, new Date().toISOString(), id]);
            
            if (result.rows.length > 0) {
                alert = result.rows[0];
            }
        } catch (dbError) {
            logger.warn('Alert database unavailable; updating in-memory alert.', dbError.message);
            const alertIdx = memoryAlerts.findIndex(a => a.id === id && a.status === 'active');
            if (alertIdx >= 0) {
                memoryAlerts[alertIdx].status = 'acknowledged';
                memoryAlerts[alertIdx].acknowledgedBy = acknowledgedBy;
                memoryAlerts[alertIdx].acknowledgedAt = new Date().toISOString();
                alert = memoryAlerts[alertIdx];
            }
        }

        if (!alert) {
            return res.status(404).json({ success: false, error: 'Alert not found or already acknowledged' });
        }

        logger.info(`Alert acknowledged: ${id} by ${acknowledgedBy}`);

        if (socketIo) {
            socketIo.emit('alert:acknowledged', { ...alert, acknowledgedBy, acknowledgedAt: new Date().toISOString() });
        }

        res.json({
            success: true,
            data: alert
        });
    } catch (err) {
        next(err);
    }
};

exports.resolveAlert = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { resolvedBy, resolution } = req.body;
        
        if (!resolvedBy) {
            return res.status(400).json({ success: false, error: 'resolvedBy is required' });
        }

        let alert = null;
        try {
            const result = await db.query(`
                UPDATE alerts 
                SET status = 'resolved', resolved_by = $1, resolved_at = $2, resolution = $3
                WHERE id = $4 AND status IN ('active', 'acknowledged')
                RETURNING *
            `, [resolvedBy, new Date().toISOString(), resolution || '', id]);
            
            if (result.rows.length > 0) {
                alert = result.rows[0];
            }
        } catch (dbError) {
            logger.warn('Alert database unavailable; updating in-memory alert.', dbError.message);
            const alertIdx = memoryAlerts.findIndex(a => a.id === id && ['active', 'acknowledged'].includes(a.status));
            if (alertIdx >= 0) {
                memoryAlerts[alertIdx].status = 'resolved';
                memoryAlerts[alertIdx].resolvedBy = resolvedBy;
                memoryAlerts[alertIdx].resolvedAt = new Date().toISOString();
                memoryAlerts[alertIdx].resolution = resolution || '';
                alert = memoryAlerts[alertIdx];
            }
        }

        if (!alert) {
            return res.status(404).json({ success: false, error: 'Alert not found or already resolved' });
        }

        logger.info(`Alert resolved: ${id} by ${resolvedBy}`);

        if (socketIo) {
            socketIo.emit('alert:resolved', { ...alert, resolvedBy, resolvedAt: new Date().toISOString(), resolution });
        }

        res.json({
            success: true,
            data: alert
        });
    } catch (err) {
        next(err);
    }
};

exports.dismissAlert = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { dismissedBy, reason } = req.body;
        
        if (!dismissedBy) {
            return res.status(400).json({ success: false, error: 'dismissedBy is required' });
        }

        let alert = null;
        try {
            const result = await db.query(`
                UPDATE alerts 
                SET status = 'dismissed', dismissed_by = $1, dismissed_at = $2, dismiss_reason = $3
                WHERE id = $4 AND status IN ('active', 'acknowledged')
                RETURNING *
            `, [dismissedBy, new Date().toISOString(), reason || '', id]);
            
            if (result.rows.length > 0) {
                alert = result.rows[0];
            }
        } catch (dbError) {
            logger.warn('Alert database unavailable; updating in-memory alert.', dbError.message);
            const alertIdx = memoryAlerts.findIndex(a => a.id === id && ['active', 'acknowledged'].includes(a.status));
            if (alertIdx >= 0) {
                memoryAlerts[alertIdx].status = 'dismissed';
                memoryAlerts[alertIdx].dismissedBy = dismissedBy;
                memoryAlerts[alertIdx].dismissedAt = new Date().toISOString();
                memoryAlerts[alertIdx].dismissReason = reason || '';
                alert = memoryAlerts[alertIdx];
            }
        }

        if (!alert) {
            return res.status(404).json({ success: false, error: 'Alert not found or already dismissed/resolved' });
        }

        logger.info(`Alert dismissed: ${id} by ${dismissedBy}`);

        if (socketIo) {
            socketIo.emit('alert:dismissed', { ...alert, dismissedBy, dismissedAt: new Date().toISOString(), dismissReason: reason || '' });
        }

        res.json({
            success: true,
            data: alert
        });
    } catch (err) {
        next(err);
    }
};

exports.getAlertStats = async (req, res, next) => {
    try {
        let stats = {
            total: 0,
            active: 0,
            acknowledged: 0,
            resolved: 0,
            dismissed: 0,
            bySeverity: { critical: 0, high: 0, medium: 0, low: 0 },
            byType: {},
        };

        try {
            const result = await db.query(`
                SELECT status, severity, type, COUNT(*) as count
                FROM alerts
                GROUP BY status, severity, type
            `);
            
            for (const row of result.rows) {
                stats.total += parseInt(row.count);
                if (row.status === 'active') stats.active += parseInt(row.count);
                else if (row.status === 'acknowledged') stats.acknowledged += parseInt(row.count);
                else if (row.status === 'resolved') stats.resolved += parseInt(row.count);
                else if (row.status === 'dismissed') stats.dismissed += parseInt(row.count);
                
                if (Object.prototype.hasOwnProperty.call(stats.bySeverity, row.severity)) {
                    stats.bySeverity[row.severity] += parseInt(row.count);
                }
                if (!stats.byType[row.type]) stats.byType[row.type] = 0;
                stats.byType[row.type] += parseInt(row.count);
            }
        } catch (err) {
            logger.warn('Alert database unavailable for stats; using in-memory.', err.message);
            for (const alert of memoryAlerts) {
                stats.total++;
                if (alert.status === 'active') stats.active++;
                else if (alert.status === 'acknowledged') stats.acknowledged++;
                else if (alert.status === 'resolved') stats.resolved++;
                else if (alert.status === 'dismissed') stats.dismissed++;
                
                if (Object.prototype.hasOwnProperty.call(stats.bySeverity, alert.severity)) {
                    stats.bySeverity[alert.severity]++;
                }
                if (!stats.byType[alert.type]) stats.byType[alert.type] = 0;
                stats.byType[alert.type]++;
            }
        }

        res.json({ success: true, data: stats });
    } catch (err) {
        next(err);
    }
};