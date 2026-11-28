const db = require('../db');
const mongoose = require('mongoose');
let IncidentModel = null;
try { IncidentModel = require('../models/Incident'); } catch (err) { logger.debug('Incident model not available:', err.message); }
const logger = require('../utils/logger');

function parseTimeWindow(query) {
  const hours = parseInt(query.hours, 10) || 24;
  const ms = hours * 60 * 60 * 1000;
  return { ms, hours };
}

exports.getMetrics = async (req, res, next) => {
  try {
    const { ms, hours } = parseTimeWindow(req.query);
    const since = Date.now() - ms;

    let alertCount = 0;
    let incidentCount = 0;
    let criticalAlerts = 0;
    let highAlerts = 0;
    let mediumAlerts = 0;
    let loginAttempts = 0;
    let blockedAttempts = 0;
    let avgResponseTime = 1.2;
    let quarantinedDevices = 0;

    if (mongoose.connection.readyState === 1 && IncidentModel) {
      const incidents = await IncidentModel.find({ timestamp: { $gte: since } }).lean();
      incidentCount = incidents.length;
    }

    try {
      const alertResult = await db.query(`
        SELECT severity, COUNT(*) as count 
        FROM alerts 
        WHERE created_at >= NOW() - INTERVAL '${hours} hours'
        GROUP BY severity
      `);
      
      for (const row of alertResult.rows) {
        alertCount += parseInt(row.count);
        if (row.severity === 'critical') criticalAlerts = parseInt(row.count);
        else if (row.severity === 'high') highAlerts = parseInt(row.count);
        else if (row.severity === 'medium') mediumAlerts = parseInt(row.count);
      }
    } catch (err) {
      logger.warn('Could not fetch alert stats from PostgreSQL', err.message);
    }

    try {
      const loginResult = await db.query(`
        SELECT 
          COUNT(*) as total,
          COUNT(CASE WHEN verdict = 'malicious' THEN 1 END) as blocked
        FROM scan_jobs 
        WHERE created_at >= NOW() - INTERVAL '${hours} hours'
      `);
      if (loginResult.rows[0]) {
        loginAttempts = parseInt(loginResult.rows[0].total);
        blockedAttempts = parseInt(loginResult.rows[0].blocked);
      }
    } catch (err) {
      logger.warn('Could not fetch login stats from PostgreSQL', err.message);
    }

    try {
      const quarantineResult = await db.query(`
        SELECT COUNT(*) as count FROM alerts 
        WHERE type = 'high_risk_device' AND status = 'active'
        AND created_at >= NOW() - INTERVAL '${hours} hours'
      `);
      quarantinedDevices = parseInt(quarantineResult.rows[0]?.count || 0);
    } catch (err) {
      logger.warn('Could not fetch quarantine stats', err.message);
    }

    const activeThreats = criticalAlerts + highAlerts + mediumAlerts;

    res.json({
      success: true,
      data: {
        activeThreats,
        activeIncidents: incidentCount,
        criticalAlerts,
        highAlerts,
        mediumAlerts,
        totalLoginAttempts: loginAttempts,
        blockedLoginAttempts: blockedAttempts,
        avgResponseTime,
        quarantinedDevices,
        totalAlerts: alertCount,
        totalIncidents: incidentCount,
        timeWindowHours: parseTimeWindow(req.query).hours,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getRecentAlerts = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const { hours } = parseTimeWindow(req.query);

    let alerts = [];

    try {
      const result = await db.query(`
        SELECT * FROM alerts 
        WHERE created_at >= NOW() - INTERVAL '${hours} hours'
        ORDER BY created_at DESC 
        LIMIT $1
      `, [limit]);
      alerts = result.rows;
    } catch (err) {
      logger.warn('Could not fetch recent alerts from PostgreSQL', err.message);
    }

    res.json({
      success: true,
      count: alerts.length,
      data: alerts,
    });
  } catch (error) {
    next(error);
  }
};

exports.getRecentIncidents = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const { ms } = parseTimeWindow(req.query);
    const since = Date.now() - ms;
    let incidents = [];

    if (mongoose.connection.readyState === 1 && IncidentModel) {
      incidents = await IncidentModel.find({ timestamp: { $gte: since } })
        .sort({ timestamp: -1 })
        .limit(limit)
        .lean();
    }

    res.json({
      success: true,
      count: incidents.length,
      data: incidents,
    });
  } catch (error) {
    next(error);
  }
};

exports.getUserRisks = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    let userRisks = [];

    if (mongoose.connection.readyState === 1 && IncidentModel) {
      const { ms } = parseTimeWindow(req.query);
      const since = Date.now() - ms;
      
      const incidents = await IncidentModel.find({ timestamp: { $gte: since } }).lean();
      
      const riskMap = new Map();
      for (const inc of incidents) {
        if (!inc.user || inc.user === 'anonymous') continue;
        const existing = riskMap.get(inc.user) || { user: inc.user, riskScore: 0, lastActivity: 0, incidentCount: 0 };
        const severityPoints = inc.severity === 'CRITICAL' ? 40 : inc.severity === 'HIGH' ? 25 : inc.severity === 'MEDIUM' ? 15 : 5;
        existing.riskScore = Math.min(100, existing.riskScore + severityPoints);
        existing.lastActivity = Math.max(existing.lastActivity, inc.timestamp);
        existing.incidentCount++;
        riskMap.set(inc.user, existing);
      }

      userRisks = Array.from(riskMap.values())
        .sort((a, b) => b.riskScore - a.riskScore)
        .slice(0, limit);
    }

    res.json({
      success: true,
      count: userRisks.length,
      data: userRisks,
    });
  } catch (error) {
    next(error);
  }
};

exports.getActivityTimeline = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 100, 500);
    const { ms } = parseTimeWindow(req.query);
    const since = Date.now() - ms;

    let events = [];

    try {
      const result = await db.query(`
        SELECT * FROM alerts 
        WHERE created_at >= NOW() - INTERVAL '${parseTimeWindow(req.query).hours} hours'
        ORDER BY created_at DESC 
        LIMIT $1
      `, [limit]);
      
      events = result.rows.map(alert => ({
        id: alert.id,
        type: alert.type,
        timestamp: new Date(alert.created_at).getTime(),
        description: alert.description || alert.title,
        severity: alert.severity,
        source_ip: alert.source_ip,
        target_user: alert.target_user,
        system: alert.system,
      }));
    } catch (err) {
      logger.warn('Could not fetch activity from PostgreSQL', err.message);
    }

    if (mongoose.connection.readyState === 1 && IncidentModel) {
      const incidents = await IncidentModel.find({ timestamp: { $gte: since } })
        .sort({ timestamp: -1 })
        .limit(limit)
        .lean();
      
      const incidentEvents = incidents.map(inc => ({
        id: `evt-${inc.id}`,
        type: 'incident_created',
        timestamp: inc.timestamp,
        description: `Incident ${inc.id} created: ${inc.title}`,
        severity: inc.severity.toLowerCase(),
        source_ip: null,
        target_user: inc.user,
        system: inc.system,
      }));
      
      events = [...events, ...incidentEvents]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, limit);
    }

    res.json({
      success: true,
      count: events.length,
      data: events,
    });
  } catch (error) {
    next(error);
  }
};

exports.getSeverityDistribution = async (req, res, next) => {
  try {
    const { ms } = parseTimeWindow(req.query);
    const since = Date.now() - ms;

    let distribution = { critical: 0, high: 0, medium: 0, low: 0 };

    try {
      const result = await db.query(`
        SELECT severity, COUNT(*) as count 
        FROM alerts 
        WHERE created_at >= NOW() - INTERVAL '${parseTimeWindow(req.query).hours} hours'
        GROUP BY severity
      `);
      
      for (const row of result.rows) {
        const sev = row.severity.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(distribution, sev)) {
          distribution[sev] = parseInt(row.count);
        }
      }
    } catch (err) {
      logger.warn('Could not fetch severity distribution', err.message);
    }

    if (mongoose.connection.readyState === 1 && IncidentModel) {
      const incidents = await IncidentModel.find({ timestamp: { $gte: since } }).lean();
      for (const inc of incidents) {
        const sev = inc.severity.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(distribution, sev)) {
          distribution[sev]++;
        }
      }
    }

    res.json({
      success: true,
      data: distribution,
    });
  } catch (error) {
    next(error);
  }
};

exports.getIncidentTrends = async (req, res, next) => {
  try {
    const hours = parseInt(req.query.hours, 10) || 24;
    const buckets = parseInt(req.query.buckets, 10) || 24;
    const bucketMs = (hours * 60 * 60 * 1000) / buckets;
    const now = Date.now();
    
    let incidents = [];

    if (mongoose.connection.readyState === 1 && IncidentModel) {
      const since = now - hours * 60 * 60 * 1000;
      incidents = await IncidentModel.find({ timestamp: { $gte: since } }).lean();
    }

    const trends = [];
    for (let i = 0; i < buckets; i++) {
      const bucketStart = now - (i + 1) * bucketMs;
      const bucketEnd = now - i * bucketMs;
      
      const bucketIncidents = incidents.filter(inc => inc.timestamp >= bucketStart && inc.timestamp < bucketEnd);
      const critical = bucketIncidents.filter(inc => inc.severity === 'CRITICAL').length;
      const high = bucketIncidents.filter(inc => inc.severity === 'HIGH').length;
      const medium = bucketIncidents.filter(inc => inc.severity === 'MEDIUM').length;
      const low = bucketIncidents.filter(inc => inc.severity === 'LOW').length;

      trends.push({
        timestamp: bucketEnd,
        label: new Date(bucketEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        total: bucketIncidents.length,
        critical,
        high,
        medium,
        low,
      });
    }

    trends.reverse();

    res.json({
      success: true,
      data: trends,
    });
  } catch (error) {
    next(error);
  }
};

exports.getScanStats = async (req, res, next) => {
  try {
    const { hours } = parseTimeWindow(req.query);

    let stats = {
      total: 0,
      completed: 0,
      pending: 0,
      failed: 0,
      malicious: 0,
      clean: 0,
    };

    try {
      const result = await db.query(`
        SELECT status, verdict, COUNT(*) as count 
        FROM scan_jobs 
        WHERE created_at >= NOW() - INTERVAL '${hours} hours'
        GROUP BY status, verdict
      `);
      
      for (const row of result.rows) {
        stats.total += parseInt(row.count);
        if (row.status === 'completed') stats.completed += parseInt(row.count);
        else if (row.status === 'pending') stats.pending += parseInt(row.count);
        else if (row.status === 'failed') stats.failed += parseInt(row.count);
        
        if (row.verdict === 'malicious') stats.malicious += parseInt(row.count);
        else if (row.verdict === 'clean') stats.clean += parseInt(row.count);
      }
    } catch (err) {
      logger.warn('Could not fetch scan stats from PostgreSQL', err.message);
    }

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

exports.getRiskSummary = async (req, res, next) => {
  try {
    const { ms } = parseTimeWindow(req.query);
    const since = Date.now() - ms;

    let highRiskUsers = 0;
    let totalUsers = 0;
    let avgRiskScore = 0;

    if (mongoose.connection.readyState === 1 && IncidentModel) {
      const incidents = await IncidentModel.find({ timestamp: { $gte: since } }).lean();
      
      const riskMap = new Map();
      for (const inc of incidents) {
        if (!inc.user || inc.user === 'anonymous') continue;
        const existing = riskMap.get(inc.user) || { user: inc.user, riskScore: 0 };
        const severityPoints = inc.severity === 'CRITICAL' ? 40 : inc.severity === 'HIGH' ? 25 : inc.severity === 'MEDIUM' ? 15 : 5;
        existing.riskScore = Math.min(100, existing.riskScore + severityPoints);
        riskMap.set(inc.user, existing);
      }

      totalUsers = riskMap.size;
      highRiskUsers = Array.from(riskMap.values()).filter(u => u.riskScore >= 70).length;
      avgRiskScore = totalUsers > 0 
        ? Math.round(Array.from(riskMap.values()).reduce((sum, u) => sum + u.riskScore, 0) / totalUsers)
        : 0;
    }

    res.json({
      success: true,
      data: {
        totalUsers,
        highRiskUsers,
        avgRiskScore,
        timeWindowHours: parseTimeWindow(req.query).hours,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getDashboardSummary = async (req, res, next) => {
  try {
    const [
      metricsRes,
      alertsRes,
      incidentsRes,
      risksRes,
      severityRes,
      scanRes,
      trendsRes,
    ] = await Promise.allSettled([
      new Promise((resolve) => {
        const mockReq = { query: req.query };
        const mockRes = {
          json: (data) => resolve(data),
          status: () => mockRes,
        };
        exports.getMetrics(mockReq, mockRes, () => {});
      }),
      new Promise((resolve) => {
        const mockReq = { query: req.query };
        const mockRes = { json: (data) => resolve(data) };
        exports.getRecentAlerts(mockReq, mockRes, () => {});
      }),
      new Promise((resolve) => {
        const mockReq = { query: req.query };
        const mockRes = { json: (data) => resolve(data) };
        exports.getRecentIncidents(mockReq, mockRes, () => {});
      }),
      new Promise((resolve) => {
        const mockReq = { query: req.query };
        const mockRes = { json: (data) => resolve(data) };
        exports.getUserRisks(mockReq, mockRes, () => {});
      }),
      new Promise((resolve) => {
        const mockReq = { query: req.query };
        const mockRes = { json: (data) => resolve(data) };
        exports.getSeverityDistribution(mockReq, mockRes, () => {});
      }),
      new Promise((resolve) => {
        const mockReq = { query: req.query };
        const mockRes = { json: (data) => resolve(data) };
        exports.getScanStats(mockReq, mockRes, () => {});
      }),
      new Promise((resolve) => {
        const mockReq = { query: req.query };
        const mockRes = { json: (data) => resolve(data) };
        exports.getIncidentTrends(mockReq, mockRes, () => {});
      }),
    ]);

    res.json({
      success: true,
      data: {
        metrics: metricsRes.status === 'fulfilled' ? metricsRes.value.data : {},
        recentAlerts: alertsRes.status === 'fulfilled' ? alertsRes.value.data : [],
        recentIncidents: incidentsRes.status === 'fulfilled' ? incidentsRes.value.data : [],
        userRisks: risksRes.status === 'fulfilled' ? risksRes.value.data : [],
        severityDistribution: severityRes.status === 'fulfilled' ? severityRes.value.data : {},
        scanStats: scanRes.status === 'fulfilled' ? scanRes.value.data : {},
        incidentTrends: trendsRes.status === 'fulfilled' ? trendsRes.value.data : [],
      },
    });
  } catch (error) {
    next(error);
  }
};