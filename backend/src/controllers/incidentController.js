const mongoose = require('mongoose');
const IncidentModel = require('../models/Incident');
const { logAudit } = require('../utils/auditLogger');
const logger = require('../utils/logger');
const db = require('../db');

let socketIo = null;
try { socketIo = require('../services/rulesEngine').io; } catch (err) { logger.debug('Socket.io not available:', err.message); }

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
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
  if (query.user) filter.user = query.user;
  if (query.from || query.to) {
    filter.timestamp = {};
    if (query.from) filter.timestamp.$gte = parseInt(query.from, 10);
    if (query.to) filter.timestamp.$lte = parseInt(query.to, 10);
  }
  if (query.search) {
    filter.$or = [
      { id: { $regex: query.search, $options: 'i' } },
      { user: { $regex: query.search, $options: 'i' } },
      { title: { $regex: query.search, $options: 'i' } },
    ];
  }
  return filter;
}

exports.listIncidents = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = buildFilter(req.query);
    const sortField = req.query.sort || 'timestamp';
    const sortOrder = req.query.order === 'asc' ? 1 : -1;
    const sort = { [sortField]: sortOrder };

    let incidents = [];
    let total = 0;

    if (mongoose.connection.readyState === 1) {
      [incidents, total] = await Promise.all([
        IncidentModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
        IncidentModel.countDocuments(filter),
      ]);
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const allIncidents = await rulesEngine.getAlerts();
      const filtered = allIncidents.filter(inc => {
        if (filter.status && inc.status !== filter.status) return false;
        if (filter.severity && inc.severity !== filter.severity) return false;
        if (filter.user && inc.user !== filter.user) return false;
        if (filter.timestamp) {
          if (filter.timestamp.$gte && inc.timestamp < filter.timestamp.$gte) return false;
          if (filter.timestamp.$lte && inc.timestamp > filter.timestamp.$lte) return false;
        }
        if (filter.$or) {
          const matches = filter.$or.some(cond => {
            const key = Object.keys(cond)[0];
            const regex = new RegExp(cond[key].$regex, cond[key].$options);
            return regex.test(inc[key] || '');
          });
          if (!matches) return false;
        }
        return true;
      });
      total = filtered.length;
      incidents = filtered.slice(skip, skip + limit);
    }

    res.json({
      success: true,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data: incidents,
    });
  } catch (error) {
    next(error);
  }
};

exports.getIncident = async (req, res, next) => {
  try {
    const { id } = req.params;
    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOne({ id }).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const incidents = await rulesEngine.getAlerts();
      incident = incidents.find(i => i.id === id) || null;
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.createIncident = async (req, res, next) => {
  try {
    const {
      user,
      severity,
      score,
      title,
      description,
      triggers,
      recommended_actions,
      involved_events,
      status = 'OPEN',
      assignedTo,
    } = req.body;

    if (!user || !severity || score === undefined) {
      return res.status(400).json({
        success: false,
        error: 'user, severity, and score are required',
      });
    }

    const incident = {
      id: `INC-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
      timestamp: Date.now(),
      status,
      user,
      severity: severity.toUpperCase(),
      score: String(score),
      title: title || `Incident for ${user}`,
      description: description || '',
      triggers: triggers || [],
      recommended_actions: recommended_actions || [],
      involved_events: involved_events || [],
      assignedTo: assignedTo || 'Unassigned',
    };

    if (mongoose.connection.readyState === 1) {
      await IncidentModel.create(incident);
    } else {
      const rulesEngine = require('../services/rulesEngine');
      rulesEngine.incidents.push(incident);
    }

    logAudit('INCIDENT_CREATED', 'SUCCESS', req.user?.userId || 'system', { incidentId: incident.id });

    if (socketIo) {
      socketIo.emit('incident:created', incident);
    }

    res.status(201).json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.updateIncident = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    delete updates.id;
    delete updates.timestamp;
    delete updates.createdAt;
    delete updates.updatedAt;

    const allowedFields = [
      'status',
      'severity',
      'score',
      'title',
      'description',
      'triggers',
      'recommended_actions',
      'involved_events',
      'assignedTo',
      'notes',
    ];

    const filteredUpdates = {};
    for (const key of allowedFields) {
      if (updates[key] !== undefined) filteredUpdates[key] = updates[key];
    }

    if (Object.keys(filteredUpdates).length === 0) {
      return res.status(400).json({ success: false, error: 'No valid fields to update' });
    }

    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOneAndUpdate(
        { id },
        { $set: filteredUpdates },
        { new: true }
      ).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const idx = rulesEngine.incidents.findIndex(i => i.id === id);
      if (idx >= 0) {
        rulesEngine.incidents[idx] = { ...rulesEngine.incidents[idx], ...filteredUpdates };
        incident = rulesEngine.incidents[idx];
      }
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    logAudit('INCIDENT_UPDATED', 'SUCCESS', req.user?.userId || 'system', {
      incidentId: id,
      changes: filteredUpdates,
    });

    if (socketIo) {
      socketIo.emit('incident:updated', { ...incident, changes: filteredUpdates });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.updateIncidentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'ESCALATED'];
    if (!status || !validStatuses.includes(status.toUpperCase())) {
      return res.status(400).json({
        success: false,
        error: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const updates = { status: status.toUpperCase() };

    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOneAndUpdate(
        { id },
        { $set: updates },
        { new: true }
      ).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const idx = rulesEngine.incidents.findIndex(i => i.id === id);
      if (idx >= 0) {
        rulesEngine.incidents[idx] = { ...rulesEngine.incidents[idx], ...updates };
        incident = rulesEngine.incidents[idx];
      }
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    logAudit('INCIDENT_STATUS_CHANGED', 'SUCCESS', req.user?.userId || 'system', {
      incidentId: id,
      newStatus: status,
    });

    if (socketIo) {
      socketIo.emit('incident:status_changed', { ...incident, previousStatus: incident.status, newStatus: status });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.assignIncident = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { assignedTo } = req.body;

    if (!assignedTo || typeof assignedTo !== 'string') {
      return res.status(400).json({ success: false, error: 'assignedTo is required' });
    }

    const updates = { assignedTo };

    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOneAndUpdate(
        { id },
        { $set: updates },
        { new: true }
      ).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const idx = rulesEngine.incidents.findIndex(i => i.id === id);
      if (idx >= 0) {
        rulesEngine.incidents[idx] = { ...rulesEngine.incidents[idx], ...updates };
        incident = rulesEngine.incidents[idx];
      }
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    logAudit('INCIDENT_ASSIGNED', 'SUCCESS', req.user?.userId || 'system', {
      incidentId: id,
      assignedTo,
    });

    if (socketIo) {
      socketIo.emit('incident:assigned', { ...incident, assignedTo, assignedBy: req.user?.userId || 'system', assignedAt: new Date().toISOString() });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.addIncidentNote = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { note, author } = req.body;

    if (!note || typeof note !== 'string') {
      return res.status(400).json({ success: false, error: 'note is required' });
    }

    const noteEntry = {
      id: `note-${Date.now()}`,
      note,
      author: author || req.user?.email || 'system',
      timestamp: Date.now(),
    };

    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOneAndUpdate(
        { id },
        { $push: { notes: noteEntry } },
        { new: true }
      ).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const idx = rulesEngine.incidents.findIndex(i => i.id === id);
      if (idx >= 0) {
        const notes = rulesEngine.incidents[idx].notes || [];
        notes.push(noteEntry);
        rulesEngine.incidents[idx].notes = notes;
        incident = rulesEngine.incidents[idx];
      }
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    logAudit('INCIDENT_NOTE_ADDED', 'SUCCESS', req.user?.userId || 'system', {
      incidentId: id,
      noteId: noteEntry.id,
    });

    if (socketIo) {
      socketIo.emit('incident:note_added', { incidentId: id, note: noteEntry });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.getIncidentTimeline = async (req, res, next) => {
  try {
    const { id } = req.params;
    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOne({ id }).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      incident = rulesEngine.incidents.find(i => i.id === id) || null;
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    const timeline = [
      {
        id: `evt-created`,
        type: 'incident_created',
        timestamp: incident.timestamp,
        description: `Incident ${incident.id} created`,
        severity: incident.severity,
        user: incident.user,
      },
      ...(incident.notes || []).map(n => ({
        id: n.id,
        type: 'note_added',
        timestamp: n.timestamp,
        description: n.note,
        author: n.author,
      })),
      ...(incident.involved_events || []).map(e => ({
        id: e,
        type: 'related_event',
        timestamp: Date.now(),
        description: `Related event: ${e}`,
      })),
    ].sort((a, b) => a.timestamp - b.timestamp);

    res.json({ success: true, data: timeline });
  } catch (error) {
    next(error);
  }
};

exports.getIncidentAlerts = async (req, res, next) => {
  try {
    const { id } = req.params;
    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOne({ id }).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      incident = rulesEngine.incidents.find(i => i.id === id) || null;
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    const alertIds = incident.alert_ids || [];
    
    if (alertIds.length === 0) {
      return res.json({ success: true, count: 0, data: [] });
    }

    let alerts = [];
    try {
      const placeholders = alertIds.map((_, i) => `$${i + 1}`).join(',');
      const result = await db.query(
        `SELECT * FROM alerts WHERE id IN (${placeholders}) ORDER BY created_at DESC`,
        alertIds
      );
      alerts = result.rows;
    } catch (err) {
      logger.warn('Could not fetch incident alerts from DB', err.message);
    }

    res.json({ success: true, count: alerts.length, data: alerts });
  } catch (error) {
    next(error);
  }
};

exports.getIncidentStats = async (req, res, next) => {
  try {
    let incidents = [];

    if (mongoose.connection.readyState === 1) {
      incidents = await IncidentModel.find().lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      incidents = await rulesEngine.getAlerts();
    }

    const stats = {
      total: incidents.length,
      byStatus: {},
      bySeverity: {},
      byUser: {},
      recentCount: 0,
      now: Date.now(),
    };

    const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;

    for (const inc of incidents) {
      stats.byStatus[inc.status] = (stats.byStatus[inc.status] || 0) + 1;
      stats.bySeverity[inc.severity] = (stats.bySeverity[inc.severity] || 0) + 1;
      stats.byUser[inc.user] = (stats.byUser[inc.user] || 0) + 1;
      if (inc.timestamp > twentyFourHoursAgo) stats.recentCount++;
    }

    res.json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
};

const VALID_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

exports.updateIncidentPriority = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { priority } = req.body;

    if (!priority || !VALID_PRIORITIES.includes(priority.toUpperCase())) {
      return res.status(400).json({
        success: false,
        error: `Invalid priority. Must be one of: ${VALID_PRIORITIES.join(', ')}`,
      });
    }

    const updates = { priority: priority.toUpperCase() };

    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOneAndUpdate(
        { id },
        { $set: updates },
        { new: true }
      ).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const idx = rulesEngine.incidents.findIndex(i => i.id === id);
      if (idx >= 0) {
        rulesEngine.incidents[idx] = { ...rulesEngine.incidents[idx], ...updates };
        incident = rulesEngine.incidents[idx];
      }
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    logAudit('INCIDENT_PRIORITY_CHANGED', 'SUCCESS', req.user?.userId || 'system', {
      incidentId: id,
      newPriority: priority,
    });

    if (socketIo) {
      socketIo.emit('incident:priority_changed', { ...incident, newPriority: priority });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.addIncidentEvidence = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { evidence_type, evidence_value, source, description, metadata } = req.body;

    if (!evidence_type || !evidence_value) {
      return res.status(400).json({ success: false, error: 'evidence_type and evidence_value are required' });
    }

    const evidenceEntry = {
      id: `ev-${Date.now()}`,
      evidence_type,
      evidence_value,
      source: source || 'analyst',
      description: description || '',
      metadata: metadata || {},
      added_by: req.user?.email || req.user?.userId || 'system',
      timestamp: Date.now(),
    };

    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOneAndUpdate(
        { id },
        { $push: { evidence: evidenceEntry } },
        { new: true }
      ).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const idx = rulesEngine.incidents.findIndex(i => i.id === id);
      if (idx >= 0) {
        const evidence = rulesEngine.incidents[idx].evidence || [];
        evidence.push(evidenceEntry);
        rulesEngine.incidents[idx].evidence = evidence;
        incident = rulesEngine.incidents[idx];
      }
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    logAudit('INCIDENT_EVIDENCE_ADDED', 'SUCCESS', req.user?.userId || 'system', {
      incidentId: id,
      evidenceId: evidenceEntry.id,
      evidence_type,
    });

    if (socketIo) {
      socketIo.emit('incident:evidence_added', { incidentId: id, evidence: evidenceEntry });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.getIncidentEvidence = async (req, res, next) => {
  try {
    const { id } = req.params;
    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOne({ id }).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      incident = rulesEngine.incidents.find(i => i.id === id) || null;
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    res.json({ success: true, data: incident.evidence || [] });
  } catch (error) {
    next(error);
  }
};

exports.resolveIncident = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { resolution_summary, closure_reason } = req.body;

    if (!resolution_summary) {
      return res.status(400).json({ success: false, error: 'resolution_summary is required' });
    }

    const updates = {
      status: 'RESOLVED',
      resolution_summary,
      closure_reason: closure_reason || '',
      closed_at: Date.now(),
      closed_by: req.user?.email || req.user?.userId || 'system',
    };

    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOneAndUpdate(
        { id },
        { $set: updates },
        { new: true }
      ).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const idx = rulesEngine.incidents.findIndex(i => i.id === id);
      if (idx >= 0) {
        rulesEngine.incidents[idx] = { ...rulesEngine.incidents[idx], ...updates };
        incident = rulesEngine.incidents[idx];
      }
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    logAudit('INCIDENT_RESOLVED', 'SUCCESS', req.user?.userId || 'system', {
      incidentId: id,
      resolution_summary,
      closure_reason,
    });

    if (socketIo) {
      socketIo.emit('incident:resolved', { ...incident, resolution_summary, closure_reason });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.closeIncident = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { closure_reason } = req.body;

    const updates = {
      status: 'CLOSED',
      closure_reason: closure_reason || '',
      closed_at: Date.now(),
      closed_by: req.user?.email || req.user?.userId || 'system',
    };

    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOneAndUpdate(
        { id },
        { $set: updates },
        { new: true }
      ).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      const idx = rulesEngine.incidents.findIndex(i => i.id === id);
      if (idx >= 0) {
        rulesEngine.incidents[idx] = { ...rulesEngine.incidents[idx], ...updates };
        incident = rulesEngine.incidents[idx];
      }
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    logAudit('INCIDENT_CLOSED', 'SUCCESS', req.user?.userId || 'system', {
      incidentId: id,
      closure_reason,
    });

    if (socketIo) {
      socketIo.emit('incident:closed', { ...incident, closure_reason });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

exports.getIncidentInvestigationStats = async (req, res, next) => {
  try {
    const { id } = req.params;
    let incident = null;

    if (mongoose.connection.readyState === 1) {
      incident = await IncidentModel.findOne({ id }).lean();
    } else {
      const rulesEngine = require('../services/rulesEngine');
      incident = rulesEngine.incidents.find(i => i.id === id) || null;
    }

    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    let relatedAlerts = [];
    let evidence = incident.evidence || [];
    let notes = incident.notes || [];

    try {
      if (incident.alert_ids && incident.alert_ids.length > 0) {
        const placeholders = incident.alert_ids.map((_, i) => `$${i + 1}`).join(',');
        const result = await db.query(
          `SELECT * FROM alerts WHERE id IN (${placeholders}) ORDER BY created_at DESC`,
          incident.alert_ids
        );
        relatedAlerts = result.rows;
      }
    } catch (err) {
      logger.warn('Could not fetch incident alerts from DB', err.message);
    }

    const stats = {
      incidentId: incident.id,
      alertCount: relatedAlerts.length,
      evidenceCount: evidence.length,
      noteCount: notes.length,
      evidenceByType: {},
      timelineEventCount: notes.length + relatedAlerts.length + (evidence.length || 0),
      daysSinceCreated: Math.floor((Date.now() - incident.timestamp) / (1000 * 60 * 60 * 24)),
      isStale: (Date.now() - incident.timestamp) > 7 * 24 * 60 * 60 * 1000,
    };

    for (const e of evidence) {
      stats.evidenceByType[e.evidence_type] = (stats.evidenceByType[e.evidence_type] || 0) + 1;
    }

    res.json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
};