const db = require('../db');
const crypto = require('crypto');
const logger = require('../utils/logger');
const { logAudit } = require('../utils/auditLogger');

let socketIo = null;
try { socketIo = require('../services/rulesEngine').io; } catch (err) { logger.debug('Socket.io not available:', err.message); }

const VALID_EVIDENCE_TYPES = [
    'alert', 'indicator', 'ip', 'domain', 'url', 'hash', 
    'device', 'user', 'log', 'attachment', 'note', 'file'
];

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

function parsePagination(query) {
    const page = Math.max(1, parseInt(query.page, 10) || DEFAULT_PAGE);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || DEFAULT_LIMIT));
    const skip = (page - 1) * limit;
    return { page, limit, skip };
}

exports.listEvidence = async (req, res, next) => {
    try {
        const { incidentId } = req.params;
        const { page, limit, skip } = parsePagination(req.query);
        
        let evidence = [];
        let total = 0;

        try {
            const countResult = await db.query(
                `SELECT COUNT(*) FROM incident_evidence WHERE incident_id = $1`,
                [incidentId]
            );
            total = parseInt(countResult.rows[0].count, 10);

            const result = await db.query(
                `SELECT * FROM incident_evidence 
                 WHERE incident_id = $1 
                 ORDER BY added_at DESC 
                 LIMIT $2 OFFSET $3`,
                [incidentId, limit, skip]
            );
            evidence = result.rows;
        } catch (err) {
            logger.warn('Evidence database unavailable', err.message);
        }

        res.json({
            success: true,
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            data: evidence
        });
    } catch (error) {
        next(error);
    }
};

exports.getEvidence = async (req, res, next) => {
    try {
        const { id } = req.params;
        let evidence = null;

        try {
            const result = await db.query('SELECT * FROM incident_evidence WHERE id = $1', [id]);
            if (result.rows.length > 0) {
                evidence = result.rows[0];
            }
        } catch (err) {
            logger.warn('Evidence database unavailable', err.message);
        }

        if (!evidence) {
            return res.status(404).json({ success: false, error: 'Evidence not found' });
        }

        res.json({ success: true, data: evidence });
    } catch (error) {
        next(error);
    }
};

exports.addEvidence = async (req, res, next) => {
    try {
        const { incidentId } = req.params;
        const { evidence_type, evidence_value, source, description, metadata } = req.body;

        if (!evidence_type || !VALID_EVIDENCE_TYPES.includes(evidence_type)) {
            return res.status(400).json({ 
                success: false, 
                error: `Invalid evidence_type. Must be one of: ${VALID_EVIDENCE_TYPES.join(', ')}` 
            });
        }

        if (!evidence_value) {
            return res.status(400).json({ success: false, error: 'evidence_value is required' });
        }

        const evidenceId = crypto.randomUUID();
        const addedBy = req.user?.email || req.user?.userId || 'system';
        const now = new Date().toISOString();

        let evidence = null;
        try {
            const result = await db.query(`
                INSERT INTO incident_evidence (id, incident_id, evidence_type, evidence_value, source, description, metadata, added_by, added_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
                RETURNING *
            `, [evidenceId, incidentId, evidence_type, evidence_value, source || 'analyst', description || '', JSON.stringify(metadata || {}), addedBy, now]);
            evidence = result.rows[0];
        } catch (dbError) {
            logger.warn('Evidence database unavailable; could not persist evidence', dbError.message);
            return res.status(503).json({ success: false, error: 'Evidence storage unavailable' });
        }

        logAudit('EVIDENCE_ADDED', 'SUCCESS', addedBy, { 
            incidentId, 
            evidenceId, 
            evidence_type,
            evidence_value: evidence_value.substring(0, 100)
        });

        if (socketIo) {
            socketIo.emit('evidence:added', { incidentId, evidence });
        }

        res.status(201).json({ success: true, data: evidence });
    } catch (error) {
        next(error);
    }
};

exports.updateEvidence = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { description, metadata } = req.body;

        const updates = {};
        if (description !== undefined) updates.description = description;
        if (metadata !== undefined) updates.metadata = JSON.stringify(metadata);
        updates.updated_at = new Date().toISOString();

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ success: false, error: 'No valid fields to update' });
        }

        let evidence = null;
        try {
            const setClause = Object.keys(updates).map((key, i) => `${key} = $${i + 2}`).join(', ');
            const values = [id, ...Object.values(updates)];
            
            const result = await db.query(
                `UPDATE incident_evidence SET ${setClause} WHERE id = $1 RETURNING *`,
                values
            );
            if (result.rows.length > 0) {
                evidence = result.rows[0];
            }
        } catch (dbError) {
            logger.warn('Evidence database unavailable', dbError.message);
        }

        if (!evidence) {
            return res.status(404).json({ success: false, error: 'Evidence not found' });
        }

        logAudit('EVIDENCE_UPDATED', 'SUCCESS', req.user?.email || 'system', { 
            evidenceId: id, 
            changes: { description, metadata } 
        });

        if (socketIo) {
            socketIo.emit('evidence:updated', { evidenceId: id, evidence });
        }

        res.json({ success: true, data: evidence });
    } catch (error) {
        next(error);
    }
};

exports.deleteEvidence = async (req, res, next) => {
    try {
        const { id } = req.params;

        let deleted = false;
        try {
            const result = await db.query('DELETE FROM incident_evidence WHERE id = $1', [id]);
            deleted = result.rowCount > 0;
        } catch (dbError) {
            logger.warn('Evidence database unavailable', dbError.message);
        }

        if (!deleted) {
            return res.status(404).json({ success: false, error: 'Evidence not found' });
        }

        logAudit('EVIDENCE_DELETED', 'SUCCESS', req.user?.email || 'system', { evidenceId: id });

        if (socketIo) {
            socketIo.emit('evidence:deleted', { evidenceId: id });
        }

        res.json({ success: true, message: 'Evidence deleted' });
    } catch (error) {
        next(error);
    }
};

exports.getEvidenceTypes = async (req, res, next) => {
    try {
        res.json({ success: true, data: VALID_EVIDENCE_TYPES });
    } catch (error) {
        next(error);
    }
};