const db = require('../db');
const logger = require('../utils/logger');

const TIME_RANGE_PRESETS = {
  '1h': { hours: 1, label: 'Last Hour' },
  '6h': { hours: 6, label: 'Last 6 Hours' },
  '24h': { hours: 24, label: 'Last 24 Hours' },
  '7d': { hours: 168, label: 'Last 7 Days' },
  '30d': { hours: 720, label: 'Last 30 Days' },
  '90d': { hours: 2160, label: 'Last 90 Days' },
  'current_month': { hours: null, label: 'Current Month', custom: true },
  'previous_month': { hours: null, label: 'Previous Month', custom: true },
};

function parseTimeRange(range) {
  if (!range || !TIME_RANGE_PRESETS[range]) {
    return { hours: 24, label: 'Last 24 Hours', preset: '24h' };
  }
  const preset = TIME_RANGE_PRESETS[range];
  if (preset.custom) {
    return { preset: range, ...preset };
  }
  return { hours: preset.hours, label: preset.label, preset: range };
}

function buildTimeFilter(hours, column = 'created_at') {
  if (!hours) return '';
  return `${column} >= NOW() - INTERVAL '${hours} hours'`;
}

function buildCustomMonthFilter(range, column = 'created_at') {
  if (range === 'current_month') {
    return `date_trunc('month', ${column}) = date_trunc('month', NOW())`;
  }
  if (range === 'previous_month') {
    return `date_trunc('month', ${column}) = date_trunc('month', NOW() - INTERVAL '1 month')`;
  }
  return '';
}

function parseDate(dateStr) {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  return isNaN(date.getTime()) ? null : date;
}

function validateDateRange(from, to) {
  const fromDate = parseDate(from);
  const toDate = parseDate(to);
  if (!fromDate || !toDate) return { valid: false, error: 'Invalid date format' };
  if (fromDate > toDate) return { valid: false, error: 'From date must be before to date' };
  const maxRange = 365 * 24 * 60 * 60 * 1000;
  if (toDate - fromDate > maxRange) return { valid: false, error: 'Date range exceeds maximum of 365 days' };
  return { valid: true, from: fromDate, to: toDate };
}

async function executeQuery(query, params = []) {
  try {
    const result = await db.query(query, params);
    return { success: true, rows: result.rows };
  } catch (err) {
    logger.warn(`Query failed: ${err.message}`);
    return { success: false, error: err.message, rows: [] };
  }
}

async function getAlertsAggregated(filters = {}) {
  const { hours, range, from, to, severity, status, type, source } = filters;
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramIndex = 1;

  if (from && to) {
    whereClause += ` AND created_at >= $${paramIndex} AND created_at <= $${paramIndex + 1}`;
    params.push(from, to);
    paramIndex += 2;
  } else if (hours) {
    whereClause += ` AND created_at >= NOW() - INTERVAL '${hours} hours'`;
  } else if (range && TIME_RANGE_PRESETS[range]?.custom) {
    whereClause += ` AND ${buildCustomMonthFilter(range, 'created_at')}`;
  } else {
    whereClause += ` AND created_at >= NOW() - INTERVAL '24 hours'`;
  }

  if (severity) {
    whereClause += ` AND severity = $${paramIndex}`;
    params.push(severity);
    paramIndex++;
  }
  if (status) {
    whereClause += ` AND status = $${paramIndex}`;
    params.push(status);
    paramIndex++;
  }
  if (type) {
    whereClause += ` AND type = $${paramIndex}`;
    params.push(type);
    paramIndex++;
  }
  if (source) {
    whereClause += ` AND source_ip = $${paramIndex}`;
    params.push(source);
    paramIndex++;
  }

  const queries = {
    total: `SELECT COUNT(*) as count FROM alerts ${whereClause}`,
    bySeverity: `SELECT severity, COUNT(*) as count FROM alerts ${whereClause} GROUP BY severity`,
    byStatus: `SELECT status, COUNT(*) as count FROM alerts ${whereClause} GROUP BY status`,
    byType: `SELECT type, COUNT(*) as count FROM alerts ${whereClause} GROUP BY type ORDER BY count DESC LIMIT 20`,
    bySource: `SELECT source_ip, COUNT(*) as count FROM alerts ${whereClause} GROUP BY source_ip ORDER BY count DESC LIMIT 20`,
    byDay: `SELECT date(created_at) as day, COUNT(*) as count FROM alerts ${whereClause} GROUP BY date(created_at) ORDER BY day`,
    byHour: `SELECT EXTRACT(HOUR FROM created_at) as hour, COUNT(*) as count FROM alerts ${whereClause} GROUP BY EXTRACT(HOUR FROM created_at) ORDER BY hour`,
    ackStats: `SELECT COUNT(*) FILTER (WHERE status = 'acknowledged') as acknowledged, COUNT(*) FILTER (WHERE status = 'resolved') as resolved, COUNT(*) FILTER (WHERE status = 'dismissed') as dismissed FROM alerts ${whereClause}`,
    avgAckTime: `SELECT AVG(EXTRACT(EPOCH FROM (acknowledged_at - created_at))/60) as avg_minutes FROM alerts WHERE acknowledged_at IS NOT NULL ${whereClause.replace('WHERE 1=1', '')}`,
    avgResolveTime: `SELECT AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/60) as avg_minutes FROM alerts WHERE resolved_at IS NOT NULL ${whereClause.replace('WHERE 1=1', '')}`,
  };

  const results = {};
  for (const [key, query] of Object.entries(queries)) {
    const result = await executeQuery(query, params);
    results[key] = result.rows;
  }

  return {
    total: parseInt(results.total[0]?.count || 0),
    bySeverity: results.bySeverity.reduce((acc, r) => { acc[r.severity] = parseInt(r.count); return acc; }, {}),
    byStatus: results.byStatus.reduce((acc, r) => { acc[r.status] = parseInt(r.count); return acc; }, {}),
    byType: results.byType.map(r => ({ type: r.type, count: parseInt(r.count) })),
    bySource: results.bySource.map(r => ({ source: r.source_ip, count: parseInt(r.count) })),
    byDay: results.byDay.map(r => ({ day: r.day, count: parseInt(r.count) })),
    byHour: results.byHour.map(r => ({ hour: parseInt(r.hour), count: parseInt(r.count) })),
    acknowledged: parseInt(results.ackStats[0]?.acknowledged || 0),
    resolved: parseInt(results.ackStats[0]?.resolved || 0),
    dismissed: parseInt(results.ackStats[0]?.dismissed || 0),
    avgAckTimeMinutes: parseFloat(results.avgAckTime[0]?.avg_minutes || 0),
    avgResolveTimeMinutes: parseFloat(results.avgResolveTime[0]?.avg_minutes || 0),
  };
}

async function getIncidentsAggregated(filters = {}) {
  const { hours, range, from, to, severity, status, assignedTo, user } = filters;
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramIndex = 1;

  if (from && to) {
    whereClause += ` AND timestamp >= $${paramIndex} AND timestamp <= $${paramIndex + 1}`;
    params.push(from, to);
    paramIndex += 2;
  } else if (hours) {
    whereClause += ` AND timestamp >= NOW() - INTERVAL '${hours} hours'`;
  } else if (range && TIME_RANGE_PRESETS[range]?.custom) {
    whereClause += ` AND ${buildCustomMonthFilter(range, 'created_at')}`;
  } else {
    whereClause += ` AND timestamp >= NOW() - INTERVAL '24 hours'`;
  }

  if (severity) {
    whereClause += ` AND severity = $${paramIndex}`;
    params.push(severity);
    paramIndex++;
  }
  if (status) {
    whereClause += ` AND status = $${paramIndex}`;
    params.push(status);
    paramIndex++;
  }
  if (assignedTo) {
    whereClause += ` AND assigned_to = $${paramIndex}`;
    params.push(assignedTo);
    paramIndex++;
  }
  if (user) {
    whereClause += ` AND user = $${paramIndex}`;
    params.push(user);
    paramIndex++;
  }

  const queries = {
    total: `SELECT COUNT(*) as count FROM incidents ${whereClause}`,
    bySeverity: `SELECT severity, COUNT(*) as count FROM incidents ${whereClause} GROUP BY severity`,
    byStatus: `SELECT status, COUNT(*) as count FROM incidents ${whereClause} GROUP BY status`,
    byAssignee: `SELECT assigned_to as assignee, COUNT(*) as count FROM incidents ${whereClause} GROUP BY assigned_to ORDER BY count DESC LIMIT 20`,
    byUser: `SELECT user, COUNT(*) as count FROM incidents ${whereClause} GROUP BY user ORDER BY count DESC LIMIT 20`,
    byDay: `SELECT date(created_at) as day, COUNT(*) as count FROM incidents ${whereClause} GROUP BY date(created_at) ORDER BY day`,
    byWeek: `SELECT date_trunc('week', created_at) as week, COUNT(*) as count FROM incidents ${whereClause} GROUP BY date_trunc('week', created_at) ORDER BY week`,
    avgResolutionTime: `SELECT AVG(EXTRACT(EPOCH FROM (closed_at - created_at))/3600) as avg_hours FROM incidents WHERE closed_at IS NOT NULL ${whereClause.replace('WHERE 1=1', '')}`,
    mttr: `SELECT AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/3600) as avg_hours FROM incidents WHERE resolved_at IS NOT NULL ${whereClause.replace('WHERE 1=1', '')}`,
    reopened: `SELECT COUNT(*) as count FROM incidents ${whereClause} AND reopened_at IS NOT NULL`,
  };

  const results = {};
  for (const [key, query] of Object.entries(queries)) {
    const result = await executeQuery(query, params);
    results[key] = result.rows;
  }

  return {
    total: parseInt(results.total[0]?.count || 0),
    bySeverity: results.bySeverity.reduce((acc, r) => { acc[r.severity] = parseInt(r.count); return acc; }, {}),
    byStatus: results.byStatus.reduce((acc, r) => { acc[r.status] = parseInt(r.count); return acc; }, {}),
    byAssignee: results.byAssignee.map(r => ({ assignee: r.assignee, count: parseInt(r.count) })),
    byUser: results.byUser.map(r => ({ user: r.user, count: parseInt(r.count) })),
    byDay: results.byDay.map(r => ({ day: r.day, count: parseInt(r.count) })),
    byWeek: results.byWeek.map(r => ({ week: r.week, count: parseInt(r.count) })),
    avgResolutionTimeHours: parseFloat(results.avgResolutionTime[0]?.avg_hours || 0),
    mttrHours: parseFloat(results.mttr[0]?.avg_hours || 0),
    reopened: parseInt(results.reopened[0]?.count || 0),
  };
}

async function getThreatIntelAggregated(filters = {}) {
  const { hours, range, from, to, type, severity, source, category } = filters;
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramIndex = 1;

  if (from && to) {
    whereClause += ` AND last_seen >= $${paramIndex} AND last_seen <= $${paramIndex + 1}`;
    params.push(from, to);
    paramIndex += 2;
  } else if (hours) {
    whereClause += ` AND last_seen >= NOW() - INTERVAL '${hours} hours'`;
  } else if (range && TIME_RANGE_PRESETS[range]?.custom) {
    whereClause += ` AND ${buildCustomMonthFilter(range, 'last_seen')}`;
  } else {
    whereClause += ` AND last_seen >= NOW() - INTERVAL '24 hours'`;
  }

  if (type) { whereClause += ` AND type = $${paramIndex++}`; params.push(type); }
  if (severity) { whereClause += ` AND severity = $${paramIndex++}`; params.push(severity); }
  if (source) { whereClause += ` AND source = $${paramIndex++}`; params.push(source); }
  if (category) { whereClause += ` AND category = $${paramIndex++}`; params.push(category); }

  const queries = {
    total: `SELECT COUNT(*) as count FROM threat_indicators ${whereClause}`,
    byType: `SELECT type, COUNT(*) as count FROM threat_indicators ${whereClause} GROUP BY type`,
    bySeverity: `SELECT severity, COUNT(*) as count FROM threat_indicators ${whereClause} GROUP BY severity`,
    bySource: `SELECT source, COUNT(*) as count FROM threat_indicators ${whereClause} GROUP BY source ORDER BY count DESC`,
    byCategory: `SELECT category, COUNT(*) as count FROM threat_indicators ${whereClause} GROUP BY category`,
    byConfidence: `SELECT 
      CASE WHEN confidence >= 80 THEN 'high'
           WHEN confidence >= 50 THEN 'medium'
           ELSE 'low' END as confidence_bucket,
      COUNT(*) as count
    FROM threat_indicators ${whereClause} GROUP BY confidence_bucket`,
    enrichmentStats: `SELECT 
      COUNT(*) FILTER (WHERE last_enriched IS NOT NULL) as enriched,
      COUNT(*) FILTER (WHERE last_enriched IS NULL) as not_enriched,
      AVG(threat_score) as avg_threat_score
    FROM threat_indicators ${whereClause}`,
    falsePositives: `SELECT COUNT(*) as count FROM threat_indicators ${whereClause} AND false_positive = true`,
    byDay: `SELECT date(last_seen) as day, COUNT(*) as count FROM threat_indicators ${whereClause} GROUP BY date(last_seen) ORDER BY day`,
  };

  const results = {};
  for (const [key, query] of Object.entries(queries)) {
    const result = await executeQuery(query, params);
    results[key] = result.rows;
  }

  return {
    total: parseInt(results.total[0]?.count || 0),
    byType: results.byType.reduce((acc, r) => { acc[r.type] = parseInt(r.count); return acc; }, {}),
    bySeverity: results.bySeverity.reduce((acc, r) => { acc[r.severity] = parseInt(r.count); return acc; }, {}),
    bySource: results.bySource.map(r => ({ source: r.source, count: parseInt(r.count) })),
    byCategory: results.byCategory.reduce((acc, r) => { acc[r.category] = parseInt(r.count); return acc; }, {}),
    byConfidence: results.byConfidence.reduce((acc, r) => { acc[r.confidence_bucket] = parseInt(r.count); return acc; }, {}),
    enrichmentStats: {
      enriched: parseInt(results.enrichmentStats[0]?.enriched || 0),
      notEnriched: parseInt(results.enrichmentStats[0]?.not_enriched || 0),
      avgThreatScore: parseFloat(results.enrichmentStats[0]?.avg_threat_score || 0),
    },
    falsePositives: parseInt(results.falsePositives[0]?.count || 0),
    byDay: results.byDay.map(r => ({ day: r.day, count: parseInt(r.count) })),
  };
}

async function getDeviceAnalytics(filters = {}) {
  const { hours, range, from, to, status, healthStatus, deviceType, organizationId } = filters;
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramIndex = 1;

  if (from && to) {
    whereClause += ` AND registered_at >= $${paramIndex} AND registered_at <= $${paramIndex + 1}`;
    params.push(from, to);
    paramIndex += 2;
  } else if (hours) {
    whereClause += ` AND registered_at >= NOW() - INTERVAL '${hours} hours'`;
  } else if (range && TIME_RANGE_PRESETS[range]?.custom) {
    whereClause += ` AND ${buildCustomMonthFilter(range, 'registered_at')}`;
  } else {
    whereClause += ` AND registered_at >= NOW() - INTERVAL '24 hours'`;
  }

  if (status) { whereClause += ` AND status = $${paramIndex++}`; params.push(status); }
  if (healthStatus) { whereClause += ` AND health_status = $${paramIndex++}`; params.push(healthStatus); }
  if (deviceType) { whereClause += ` AND device_type = $${paramIndex++}`; params.push(deviceType); }
  if (organizationId) { whereClause += ` AND organization_id = $${paramIndex++}`; params.push(organizationId); }

  const queries = {
    total: `SELECT COUNT(*) as count FROM devices ${whereClause}`,
    byStatus: `SELECT status, COUNT(*) as count FROM devices ${whereClause} GROUP BY status`,
    byHealthStatus: `SELECT health_status, COUNT(*) as count FROM devices ${whereClause} GROUP BY health_status`,
    byType: `SELECT device_type, COUNT(*) as count FROM devices ${whereClause} GROUP BY device_type`,
    byOS: `SELECT os, COUNT(*) as count FROM devices ${whereClause} GROUP BY os ORDER BY count DESC LIMIT 20`,
    highRisk: `SELECT COUNT(*) as count FROM devices ${whereClause} AND risk_score >= 0.7`,
    withAlerts: `SELECT COUNT(DISTINCT d.id) as count FROM devices d JOIN alerts a ON a.target_user = d.user_id ${whereClause.replace('WHERE 1=1', '')}`,
    withIncidents: `SELECT COUNT(DISTINCT d.id) as count FROM devices d JOIN incidents i ON i.user = d.user_id ${whereClause.replace('WHERE 1=1', '')}`,
    byRiskLevel: `SELECT 
      CASE WHEN risk_score >= 0.7 THEN 'critical'
           WHEN risk_score >= 0.5 THEN 'high'
           WHEN risk_score >= 0.3 THEN 'medium'
           ELSE 'low' END as risk_level,
      COUNT(*) as count
    FROM devices ${whereClause} GROUP BY risk_level`,
    byDay: `SELECT date(registered_at) as day, COUNT(*) as count FROM devices ${whereClause} GROUP BY date(registered_at) ORDER BY day`,
  };

  const results = {};
  for (const [key, query] of Object.entries(queries)) {
    const result = await executeQuery(query, params);
    results[key] = result.rows;
  }

  return {
    total: parseInt(results.total[0]?.count || 0),
    byStatus: results.byStatus.reduce((acc, r) => { acc[r.status] = parseInt(r.count); return acc; }, {}),
    byHealthStatus: results.byHealthStatus.reduce((acc, r) => { acc[r.health_status] = parseInt(r.count); return acc; }, {}),
    byType: results.byType.reduce((acc, r) => { acc[r.device_type] = parseInt(r.count); return acc; }, {}),
    byOS: results.byOS.map(r => ({ os: r.os, count: parseInt(r.count) })),
    highRisk: parseInt(results.highRisk[0]?.count || 0),
    withAlerts: parseInt(results.withAlerts[0]?.count || 0),
    withIncidents: parseInt(results.withIncidents[0]?.count || 0),
    byRiskLevel: results.byRiskLevel.reduce((acc, r) => { acc[r.risk_level] = parseInt(r.count); return acc; }, {}),
    byDay: results.byDay.map(r => ({ day: r.day, count: parseInt(r.count) })),
  };
}

async function getScanAnalytics(filters = {}) {
  const { hours, range, from, to, status, scanType, deviceId } = filters;
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramIndex = 1;

  if (from && to) {
    whereClause += ` AND created_at >= $${paramIndex} AND created_at <= $${paramIndex + 1}`;
    params.push(from, to);
    paramIndex += 2;
  } else if (hours) {
    whereClause += ` AND created_at >= NOW() - INTERVAL '${hours} hours'`;
  } else if (range && TIME_RANGE_PRESETS[range]?.custom) {
    whereClause += ` AND ${buildCustomMonthFilter(range, 'created_at')}`;
  } else {
    whereClause += ` AND created_at >= NOW() - INTERVAL '24 hours'`;
  }

  if (status) { whereClause += ` AND status = $${paramIndex++}`; params.push(status); }
  if (scanType) { whereClause += ` AND (details->>'scan_type') = $${paramIndex++}`; params.push(scanType); }
  if (deviceId) {
    whereClause += ` AND id IN (SELECT scan_job_id FROM device_scans WHERE device_id = $${paramIndex++})`;
    params.push(deviceId);
  }

  const queries = {
    total: `SELECT COUNT(*) as count FROM scan_jobs ${whereClause}`,
    byStatus: `SELECT status, COUNT(*) as count FROM scan_jobs ${whereClause} GROUP BY status`,
    byType: `SELECT (details->>'scan_type') as scan_type, COUNT(*) as count FROM scan_jobs ${whereClause} GROUP BY scan_type`,
    findings: `SELECT severity, COUNT(*) as count FROM scan_findings sf JOIN scan_jobs sj ON sf.scan_job_id = sj.id ${whereClause} GROUP BY severity`,
    byTypeFindings: `SELECT sf.finding_type, COUNT(*) as count FROM scan_findings sf JOIN scan_jobs sj ON sf.scan_job_id = sj.id ${whereClause} GROUP BY sf.finding_type`,
    avgDuration: `SELECT AVG(duration_ms) as avg_ms FROM scan_executions WHERE scan_job_id IN (SELECT id FROM scan_jobs ${whereClause}) AND status = 'completed'`,
    successRate: `SELECT 
      COUNT(*) FILTER (WHERE status = 'completed') as completed,
      COUNT(*) FILTER (WHERE status = 'failed') as failed,
      COUNT(*) as total
    FROM scan_executions WHERE scan_job_id IN (SELECT id FROM scan_jobs ${whereClause})`,
    byDay: `SELECT date(created_at) as day, COUNT(*) as count FROM scan_jobs ${whereClause} GROUP BY date(created_at) ORDER BY day`,
    topDevices: `SELECT ds.device_id, COUNT(*) as count FROM device_scans ds JOIN scan_jobs sj ON ds.scan_job_id = sj.id ${whereClause.replace('WHERE 1=1', '')} GROUP BY ds.device_id ORDER BY count DESC LIMIT 20`,
  };

  const results = {};
  for (const [key, query] of Object.entries(queries)) {
    const result = await executeQuery(query, params);
    results[key] = result.rows;
  }

  const total = parseInt(results.total[0]?.count || 0);
  const completed = parseInt(results.successRate[0]?.completed || 0);
  const failed = parseInt(results.successRate[0]?.failed || 0);
  const totalExecutions = parseInt(results.successRate[0]?.total || 0);

  return {
    total,
    byStatus: results.byStatus.reduce((acc, r) => { acc[r.status] = parseInt(r.count); return acc; }, {}),
    byType: results.byType.map(r => ({ type: r.scan_type, count: parseInt(r.count) })),
    findingsBySeverity: results.findings.reduce((acc, r) => { acc[r.severity] = parseInt(r.count); return acc; }, {}),
    findingsByType: results.byTypeFindings.map(r => ({ type: r.finding_type, count: parseInt(r.count) })),
    avgDurationMs: parseInt(results.avgDuration[0]?.avg_ms || 0),
    successRate: totalExecutions > 0 ? (completed / totalExecutions) * 100 : 0,
    completed,
    failed,
    byDay: results.byDay.map(r => ({ day: r.day, count: parseInt(r.count) })),
    topDevices: results.topDevices.map(r => ({ deviceId: r.device_id, count: parseInt(r.count) })),
  };
}

async function getResponseInvestigationAnalytics(filters = {}) {
  const { hours, range, from, to, status, actionType } = filters;
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramIndex = 1;

  if (from && to) {
    whereClause += ` AND created_at >= $${paramIndex} AND created_at <= $${paramIndex + 1}`;
    params.push(from, to);
    paramIndex += 2;
  } else if (hours) {
    whereClause += ` AND created_at >= NOW() - INTERVAL '${hours} hours'`;
  } else if (range && TIME_RANGE_PRESETS[range]?.custom) {
    whereClause += ` AND ${buildCustomMonthFilter(range, 'created_at')}`;
  } else {
    whereClause += ` AND created_at >= NOW() - INTERVAL '24 hours'`;
  }

  if (status) { whereClause += ` AND status = $${paramIndex++}`; params.push(status); }
  if (actionType) { whereClause += ` AND action_type = $${paramIndex++}`; params.push(actionType); }

  const queries = {
    totalRequests: `SELECT COUNT(*) as count FROM response_requests ${whereClause}`,
    byStatus: `SELECT status, COUNT(*) as count FROM response_requests ${whereClause} GROUP BY status`,
    byAction: `SELECT action_type, COUNT(*) as count FROM response_requests ${whereClause} GROUP BY action_type`,
    byTargetType: `SELECT target_type, COUNT(*) as count FROM response_requests ${whereClause} GROUP BY target_type`,
    approvedCount: `SELECT COUNT(*) as count FROM response_requests ${whereClause} AND status = 'approved'`,
    rejectedCount: `SELECT COUNT(*) as count FROM response_requests ${whereClause} AND status = 'rejected'`,
    executedCount: `SELECT COUNT(*) as count FROM response_requests ${whereClause} AND status = 'executed'`,
    dryRunCount: `SELECT COUNT(*) as count FROM response_requests ${whereClause} AND is_dry_run = true`,
    liveCount: `SELECT COUNT(*) as count FROM response_requests ${whereClause} AND is_dry_run = false`,
    byDay: `SELECT date(created_at) as day, COUNT(*) as count FROM response_requests ${whereClause} GROUP BY date(created_at) ORDER BY day`,
    playbookExecutions: `SELECT status, COUNT(*) as count FROM playbook_executions ${whereClause} GROUP BY status`,
    playbookSteps: `SELECT pe.playbook_id, pe.current_step, pe.status FROM playbook_executions pe WHERE pe.incident_id IN (SELECT id FROM incidents ${whereClause.replace('WHERE 1=1', '')})`,
  };

  const results = {};
  for (const [key, query] of Object.entries(queries)) {
    const result = await executeQuery(query, params);
    results[key] = result.rows;
  }

  return {
    totalRequests: parseInt(results.totalRequests[0]?.count || 0),
    byStatus: results.byStatus.reduce((acc, r) => { acc[r.status] = parseInt(r.count); return acc; }, {}),
    byAction: results.byAction.map(r => ({ action: r.action_type, count: parseInt(r.count) })),
    byTargetType: results.byTargetType.reduce((acc, r) => { acc[r.target_type] = parseInt(r.count); return acc; }, {}),
    approved: parseInt(results.approvedCount[0]?.count || 0),
    rejected: parseInt(results.rejectedCount[0]?.count || 0),
    executed: parseInt(results.executedCount[0]?.count || 0),
    dryRun: parseInt(results.dryRunCount[0]?.count || 0),
    live: parseInt(results.liveCount[0]?.count || 0),
    byDay: results.byDay.map(r => ({ day: r.day, count: parseInt(r.count) })),
    playbookExecutions: results.playbookExecutions.reduce((acc, r) => { acc[r.status] = parseInt(r.count); return acc; }, {}),
  };
}

async function getSecurityEventsAnalytics(filters = {}) {
  const { hours, range, from, to, type, severity, user, system } = filters;
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramIndex = 1;

  if (from && to) {
    whereClause += ` AND timestamp >= $${paramIndex} AND timestamp <= $${paramIndex + 1}`;
    params.push(from, to);
    paramIndex += 2;
  } else if (hours) {
    whereClause += ` AND timestamp >= NOW() - INTERVAL '${hours} hours'`;
  } else if (range && TIME_RANGE_PRESETS[range]?.custom) {
    whereClause += ` AND ${buildCustomMonthFilter(range, 'timestamp')}`;
  } else {
    whereClause += ` AND timestamp >= NOW() - INTERVAL '24 hours'`;
  }

  if (type) { whereClause += ` AND type = $${paramIndex++}`; params.push(type); }
  if (severity) { whereClause += ` AND severity = $${paramIndex++}`; params.push(severity); }
  if (user) { whereClause += ` AND user = $${paramIndex++}`; params.push(user); }
  if (system) { whereClause += ` AND system = $${paramIndex++}`; params.push(system); }

  const queries = {
    total: `SELECT COUNT(*) as count FROM events ${whereClause}`,
    byType: `SELECT type, COUNT(*) as count FROM events ${whereClause} GROUP BY type ORDER BY count DESC LIMIT 20`,
    bySeverity: `SELECT severity, COUNT(*) as count FROM events ${whereClause} GROUP BY severity`,
    byUser: `SELECT user, COUNT(*) as count FROM events ${whereClause} GROUP BY user ORDER BY count DESC LIMIT 20`,
    bySystem: `SELECT system, COUNT(*) as count FROM events ${whereClause} GROUP BY system ORDER BY count DESC LIMIT 20`,
    byDay: `SELECT date(timestamp) as day, COUNT(*) as count FROM events ${whereClause} GROUP BY date(timestamp) ORDER BY day`,
    byHour: `SELECT EXTRACT(HOUR FROM timestamp) as hour, COUNT(*) as count FROM events ${whereClause} GROUP BY EXTRACT(HOUR FROM timestamp) ORDER BY hour`,
    bySourceIP: `SELECT source_ip, COUNT(*) as count FROM events ${whereClause} GROUP BY source_ip ORDER BY count DESC LIMIT 20`,
  };

  const results = {};
  for (const [key, query] of Object.entries(queries)) {
    const result = await executeQuery(query, params);
    results[key] = result.rows;
  }

  return {
    total: parseInt(results.total[0]?.count || 0),
    byType: results.byType.map(r => ({ type: r.type, count: parseInt(r.count) })),
    bySeverity: results.bySeverity.reduce((acc, r) => { acc[r.severity] = parseInt(r.count); return acc; }, {}),
    byUser: results.byUser.map(r => ({ user: r.user, count: parseInt(r.count) })),
    bySystem: results.bySystem.map(r => ({ system: r.system, count: parseInt(r.count) })),
    byDay: results.byDay.map(r => ({ day: r.day, count: parseInt(r.count) })),
    byHour: results.byHour.map(r => ({ hour: parseInt(r.hour), count: parseInt(r.count) })),
    bySourceIP: results.bySourceIP.map(r => ({ ip: r.source_ip, count: parseInt(r.count) })),
  };
}

async function getExecutiveOverview(filters = {}) {
  const [alerts, incidents, threatIntel, devices, scans, response, events, riskSummary] = await Promise.all([
    getAlertsAggregated(filters),
    getIncidentsAggregated(filters),
    getThreatIntelAggregated(filters),
    getDeviceAnalytics(filters),
    getScanAnalytics(filters),
    getResponseInvestigationAnalytics(filters),
    getSecurityEventsAnalytics(filters),
    getRiskSummary(filters),
  ]);

  return {
    summary: {
      totalEvents: events.total,
      totalAlerts: alerts.total,
      criticalAlerts: alerts.bySeverity.critical || 0,
      highAlerts: alerts.bySeverity.high || 0,
      mediumAlerts: alerts.bySeverity.medium || 0,
      lowAlerts: alerts.bySeverity.low || 0,
      totalIncidents: incidents.total,
      activeIncidents: (incidents.byStatus.OPEN || 0) + (incidents.byStatus.IN_PROGRESS || 0) + (incidents.byStatus.INVESTIGATING || 0),
      containedIncidents: incidents.byStatus.CONTAINED || 0,
      resolvedIncidents: incidents.byStatus.RESOLVED || 0,
      closedIncidents: incidents.byStatus.CLOSED || 0,
      totalIndicators: threatIntel.total,
      criticalIndicators: threatIntel.bySeverity.critical || 0,
      highIndicators: threatIntel.bySeverity.high || 0,
      totalDevices: devices.total,
      onlineDevices: devices.byStatus.online || 0,
      offlineDevices: devices.byStatus.offline || 0,
      degradedDevices: devices.byStatus.degraded || 0,
      highRiskDevices: devices.highRisk,
      devicesWithAlerts: devices.withAlerts,
      totalScans: scans.total,
      completedScans: scans.completed,
      failedScans: scans.failed,
      totalFindings: scans.findingsBySeverity ? Object.values(scans.findingsBySeverity).reduce((a, b) => a + b, 0) : 0,
      criticalFindings: scans.findingsBySeverity?.critical || 0,
      highFindings: scans.findingsBySeverity?.high || 0,
      responseRequests: response.totalRequests,
      approvedResponses: response.approved,
      executedResponses: response.executed,
    },
    kpis: {
      activeThreats: alerts.bySeverity.critical + alerts.bySeverity.high,
      alertAcknowledgementRate: alerts.total > 0 ? ((alerts.acknowledged / alerts.total) * 100).toFixed(1) : 0,
      alertResolutionRate: alerts.total > 0 ? ((alerts.resolved / alerts.total) * 100).toFixed(1) : 0,
      incidentResolutionRate: incidents.total > 0 ? ((incidents.byStatus.RESOLVED / incidents.total) * 100).toFixed(1) : 0,
      meanTimeToAcknowledge: alerts.avgAckTimeMinutes.toFixed(1),
      meanTimeToRespond: alerts.avgResolveTimeMinutes.toFixed(1),
      meanTimeToResolveIncidents: incidents.mttrHours.toFixed(1),
      scanSuccessRate: scans.successRate.toFixed(1),
      deviceHealthRate: devices.total > 0 ? ((devices.byHealthStatus.healthy / devices.total) * 100).toFixed(1) : 0,
      threatIntelCoverage: threatIntel.total > 0 ? ((threatIntel.enrichmentStats.enriched / threatIntel.total) * 100).toFixed(1) : 0,
    },
    trends: {
      alertsByDay: alerts.byDay,
      incidentsByDay: incidents.byDay,
      threatIntelByDay: threatIntel.byDay,
      devicesByDay: devices.byDay,
      scansByDay: scans.byDay,
      eventsByDay: events.byDay,
    },
    distributions: {
      alertsBySeverity: alerts.bySeverity,
      alertsByStatus: alerts.byStatus,
      alertsByType: alerts.byType,
      incidentsBySeverity: incidents.bySeverity,
      incidentsByStatus: incidents.byStatus,
      threatIntelByType: threatIntel.byType,
      threatIntelBySource: threatIntel.bySource,
      devicesByStatus: devices.byStatus,
      devicesByHealth: devices.byHealthStatus,
      devicesByType: devices.byType,
      devicesByRisk: devices.byRiskLevel,
      scansByStatus: scans.byStatus,
      scansByType: scans.byType,
      findingsBySeverity: scans.findingsBySeverity,
      responseByStatus: response.byStatus,
      responseByAction: response.byAction,
    },
    riskSummary,
    timeWindow: filters.range || '24h',
    generatedAt: new Date().toISOString(),
  };
}

async function getRiskSummary(filters = {}) {
  const { hours, range, from, to } = filters;
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramIndex = 1;

  if (from && to) {
    whereClause += ` AND timestamp >= $${paramIndex} AND timestamp <= $${paramIndex + 1}`;
    params.push(from, to);
    paramIndex += 2;
  } else if (hours) {
    whereClause += ` AND timestamp >= NOW() - INTERVAL '${hours} hours'`;
  } else if (range && TIME_RANGE_PRESETS[range]?.custom) {
    whereClause += ` AND ${buildCustomMonthFilter(range, 'created_at')}`;
  } else {
    whereClause += ` AND timestamp >= NOW() - INTERVAL '24 hours'`;
  }

  const queries = {
    userRisks: `SELECT user, SUM(
      CASE severity WHEN 'CRITICAL' THEN 40 WHEN 'HIGH' THEN 25 WHEN 'MEDIUM' THEN 15 ELSE 5 END
    ) as risk_score FROM incidents ${whereClause} GROUP BY user ORDER BY risk_score DESC LIMIT 50`,
    avgRiskScore: `SELECT AVG(risk_score) as avg_score FROM (SELECT user, SUM(
      CASE severity WHEN 'CRITICAL' THEN 40 WHEN 'HIGH' THEN 25 WHEN 'MEDIUM' THEN 15 ELSE 5 END
    ) as risk_score FROM incidents ${whereClause} GROUP BY user) sub`,
    highRiskUsers: `SELECT COUNT(*) as count FROM (SELECT user, SUM(
      CASE severity WHEN 'CRITICAL' THEN 40 WHEN 'HIGH' THEN 25 WHEN 'MEDIUM' THEN 15 ELSE 5 END
    ) as risk_score FROM incidents ${whereClause} GROUP BY user HAVING SUM(
      CASE severity WHEN 'CRITICAL' THEN 40 WHEN 'HIGH' THEN 25 WHEN 'MEDIUM' THEN 15 ELSE 5 END
    ) >= 70) sub`,
    totalUsers: `SELECT COUNT(DISTINCT user) as count FROM incidents ${whereClause} AND user != 'anonymous'`,
  };

  const results = {};
  for (const [key, query] of Object.entries(queries)) {
    const result = await executeQuery(query, params);
    results[key] = result.rows;
  }

  return {
    userRisks: results.userRisks.map(r => ({ user: r.user, riskScore: parseInt(r.risk_score) })),
    avgRiskScore: parseFloat(results.avgRiskScore[0]?.avg_score || 0),
    highRiskUsers: parseInt(results.highRiskUsers[0]?.count || 0),
    totalUsers: parseInt(results.totalUsers[0]?.count || 0),
  };
}

module.exports = {
  TIME_RANGE_PRESETS,
  parseTimeRange,
  parseDate,
  validateDateRange,
  buildTimeFilter,
  buildCustomMonthFilter,
  executeQuery,
  getAlertsAggregated,
  getIncidentsAggregated,
  getThreatIntelAggregated,
  getDeviceAnalytics,
  getScanAnalytics,
  getResponseInvestigationAnalytics,
  getSecurityEventsAnalytics,
  getExecutiveOverview,
  getRiskSummary,
};