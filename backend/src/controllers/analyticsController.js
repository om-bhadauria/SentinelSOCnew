const analyticsService = require('../services/analyticsService');
const logger = require('../utils/logger');
const { logAudit } = require('../utils/auditLogger');

let socketIo = null;
try { socketIo = require('../services/rulesEngine').io; } catch (err) { logger.debug('Socket.io not available:', err.message); }

function parseFilters(req) {
  const { range, hours, from, to, severity, status, type, source, assignedTo, user, deviceType, organizationId, scanType, deviceId, actionType } = req.query;
  return {
    range,
    hours: hours ? parseInt(hours, 10) : undefined,
    from,
    to,
    severity,
    status,
    type,
    source,
    assignedTo,
    user,
    deviceType,
    organizationId,
    scanType,
    deviceId,
    actionType,
  };
}

function validateTimeRange(range, hours, from, to) {
  if (from && to) {
    const result = analyticsService.validateDateRange(from, to);
    if (!result.valid) {
      return { valid: false, error: result.error };
    }
    return { valid: true, from: result.from, to: result.to };
  }
  if (range && !analyticsService.TIME_RANGE_PRESETS[range]) {
    return { valid: false, error: `Invalid time range: ${range}` };
  }
  if (hours && (hours < 1 || hours > 8760)) {
    return { valid: false, error: 'Hours must be between 1 and 8760' };
  }
  return { valid: true };
}

exports.getExecutiveOverview = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const overview = await analyticsService.getExecutiveOverview(filters);

    logAudit('ANALYTICS_EXECUTIVE_OVERVIEW', 'SUCCESS', req.user?.userId || 'system', {
      timeWindow: filters.range || '24h',
    });

    if (socketIo) {
      socketIo.emit('analytics:overview_updated', { overview, timestamp: new Date().toISOString() });
    }

    res.json({ success: true, data: overview });
  } catch (error) {
    next(error);
  }
};

exports.getSecurityEventsAnalytics = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const analytics = await analyticsService.getSecurityEventsAnalytics(filters);

    logAudit('ANALYTICS_SECURITY_EVENTS', 'SUCCESS', req.user?.userId || 'system', {
      timeWindow: filters.range || '24h',
    });

    res.json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};

exports.getAlertAnalytics = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const analytics = await analyticsService.getAlertsAggregated(filters);

    logAudit('ANALYTICS_ALERTS', 'SUCCESS', req.user?.userId || 'system', {
      timeWindow: filters.range || '24h',
    });

    res.json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};

exports.getIncidentAnalytics = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const analytics = await analyticsService.getIncidentAnalytics(filters);

    logAudit('ANALYTICS_INCIDENTS', 'SUCCESS', req.user?.userId || 'system', {
      timeWindow: filters.range || '24h',
    });

    res.json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};

exports.getThreatIntelAnalytics = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const analytics = await analyticsService.getThreatIntelAnalytics(filters);

    logAudit('ANALYTICS_THREAT_INTEL', 'SUCCESS', req.user?.userId || 'system', {
      timeWindow: filters.range || '24h',
    });

    res.json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};

exports.getDeviceAnalytics = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const analytics = await analyticsService.getDeviceAnalytics(filters);

    logAudit('ANALYTICS_DEVICES', 'SUCCESS', req.user?.userId || 'system', {
      timeWindow: filters.range || '24h',
    });

    res.json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};

exports.getScanAnalytics = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const analytics = await analyticsService.getScanAnalytics(filters);

    logAudit('ANALYTICS_SCANS', 'SUCCESS', req.user?.userId || 'system', {
      timeWindow: filters.range || '24h',
    });

    res.json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};

exports.getResponseInvestigationAnalytics = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const analytics = await analyticsService.getResponseInvestigationAnalytics(filters);

    logAudit('ANALYTICS_RESPONSE_INVESTIGATION', 'SUCCESS', req.user?.userId || 'system', {
      timeWindow: filters.range || '24h',
    });

    res.json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};

exports.getRiskSummary = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const riskSummary = await analyticsService.getRiskSummary(filters);

    logAudit('ANALYTICS_RISK_SUMMARY', 'SUCCESS', req.user?.userId || 'system', {
      timeWindow: filters.range || '24h',
    });

    res.json({ success: true, data: riskSummary });
  } catch (error) {
    next(error);
  }
};

exports.getTimeRangePresets = async (req, res, next) => {
  try {
    res.json({ success: true, data: analyticsService.TIME_RANGE_PRESETS });
  } catch (error) {
    next(error);
  }
};

exports.getTrendComparison = async (req, res, next) => {
  try {
    const { currentRange, comparisonRange } = req.query;
    if (!currentRange || !comparisonRange) {
      return res.status(400).json({ success: false, error: 'currentRange and comparisonRange are required' });
    }

    const currentFilters = { range: currentRange };
    const comparisonFilters = { range: comparisonRange };

    const [current, comparisonData] = await Promise.all([
      analyticsService.getExecutiveOverview(currentFilters),
      analyticsService.getExecutiveOverview(comparisonFilters),
    ]);

    const compare = (current, comparison, label) => {
      const curr = current.summary[label] || 0;
      const comp = comparison.summary[label] || 0;
      const diff = curr - comp;
      const pct = comp > 0 ? ((diff / comp) * 100).toFixed(1) : 0;
      return { current: curr, comparison: comp, difference: diff, percentChange: pct };
    };

    const metrics = [
      'totalEvents', 'totalAlerts', 'criticalAlerts', 'highAlerts',
      'totalIncidents', 'activeIncidents', 'resolvedIncidents',
      'totalIndicators', 'totalDevices', 'highRiskDevices',
      'totalScans', 'totalFindings', 'responseRequests'
    ];

    const comparisonResult = metrics.reduce((acc, label) => {
      acc[label] = compare(current, comparisonData, label);
      return acc;
    }, {});

    res.json({ success: true, data: { comparison: comparisonResult, currentRange, comparisonRange } });
  } catch (error) {
    next(error);
  }
};

exports.getTopMetrics = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const validation = validateTimeRange(filters.range, filters.hours, filters.from, filters.to);
    if (!validation.valid) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const [alerts, incidents, threatIntel, devices, scans] = await Promise.all([
      analyticsService.getAlertsAggregated(filters),
      analyticsService.getIncidentAnalytics(filters),
      analyticsService.getThreatIntelAnalytics(filters),
      analyticsService.getDeviceAnalytics(filters),
      analyticsService.getScanAnalytics(filters),
    ]);

    const topMetrics = {
      topAlertTypes: alerts.byType.slice(0, 10),
      topAlertSources: alerts.bySource.slice(0, 10),
      topIncidentUsers: incidents.byUser.slice(0, 10),
      topIncidentAssignees: incidents.byAssignee.slice(0, 10),
      topThreatSources: threatIntel.bySource.slice(0, 10),
      topThreatTypes: Object.entries(threatIntel.byType).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([type, count]) => ({ type, count })),
      topDeviceOS: devices.byOS.slice(0, 10),
      topDeviceTypes: Object.entries(devices.byType).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([type, count]) => ({ type, count })),
      topScanTypes: Object.entries(scans.byType).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([type, count]) => ({ type, count })),
      topFindingTypes: Object.entries(scans.findingsByType || {}).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([type, count]) => ({ type, count })),
      topDeviceRisks: devices.byRiskLevel ? Object.entries(devices.byRiskLevel).map(([level, count]) => ({ level, count })) : [],
      topDeviceFindings: scans.findingsByType ? Object.entries(scans.findingsByType).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([type, count]) => ({ type, count })) : [],
    };

    res.json({ success: true, data: topMetrics });
  } catch (error) {
    next(error);
  }
};

exports.exportAnalyticsCSV = async (req, res, next) => {
  try {
    const { type, range, hours, from, to, filters: filterStr, sections: sectionsStr } = req.query;
    if (!type) {
      return res.status(400).json({ success: false, error: 'Export type is required' });
    }

    let selectedSections = [];
    if (sectionsStr) {
      try {
        selectedSections = JSON.parse(sectionsStr);
        if (!Array.isArray(selectedSections)) {
          selectedSections = [];
        }
      } catch (e) {
        selectedSections = [];
      }
    }

    const filters = parseFilters(req);
    filters.range = range;
    filters.hours = hours ? parseInt(hours, 10) : undefined;
    filters.from = from;
    filters.to = to;

    if (filterStr) {
      try {
        Object.assign(filters, JSON.parse(filterStr));
      } catch (e) {
        return res.status(400).json({ success: false, error: 'Invalid filters JSON' });
      }
    }

    let data = [];
    let filename = `analytics_${type}_${new Date().toISOString().split('T')[0]}.csv`;

    switch (type) {
      case 'alerts': {
        const alerts = await analyticsService.getAlertsAggregated(filters);
        data = alerts.byDay.map(r => ({
          Date: r.day,
          Total_Alerts: r.count,
        }));
        filename = `alerts_daily_${new Date().toISOString().split('T')[0]}.csv`;
        break;
      }
      case 'incidents': {
        const incidents = await analyticsService.getIncidentAnalytics(filters);
        data = incidents.byDay.map(r => ({
          Date: r.day,
          Total_Incidents: r.count,
        }));
        filename = `incidents_daily_${new Date().toISOString().split('T')[0]}.csv`;
        break;
      }
      case 'threat_intel': {
        const threatIntel = await analyticsService.getThreatIntelAnalytics(filters);
        data = threatIntel.byDay.map(r => ({
          Date: r.day,
          Total_Indicators: r.count,
        }));
        filename = `threat_intel_daily_${new Date().toISOString().split('T')[0]}.csv`;
        break;
      }
      case 'devices': {
        const devices = await analyticsService.getDeviceAnalytics(filters);
        data = devices.byDay.map(r => ({
          Date: r.day,
          New_Devices: r.count,
        }));
        filename = `devices_daily_${new Date().toISOString().split('T')[0]}.csv`;
        break;
      }
      case 'scans': {
        const scans = await analyticsService.getScanAnalytics(filters);
        data = scans.byDay.map(r => ({
          Date: r.day,
          Total_Scans: r.count,
        }));
        filename = `scans_daily_${new Date().toISOString().split('T')[0]}.csv`;
        break;
      }
      case 'executive': {
        const overview = await analyticsService.getExecutiveOverview(filters);
        const executiveSections = {
          'Executive Summary': () => [
            { Metric: 'Total Events', Value: overview.summary.totalEvents },
            { Metric: 'Total Alerts', Value: overview.summary.totalAlerts },
            { Metric: 'Critical Alerts', Value: overview.summary.criticalAlerts },
            { Metric: 'High Alerts', Value: overview.summary.highAlerts },
            { Metric: 'Total Incidents', Value: overview.summary.totalIncidents },
            { Metric: 'Active Incidents', Value: overview.summary.activeIncidents },
            { Metric: 'Resolved Incidents', Value: overview.summary.resolvedIncidents },
            { Metric: 'Total Indicators', Value: overview.summary.totalIndicators },
            { Metric: 'Total Devices', Value: overview.summary.totalDevices },
            { Metric: 'High Risk Devices', Value: overview.summary.highRiskDevices },
            { Metric: 'Total Scans', Value: overview.summary.totalScans },
            { Metric: 'Completed Scans', Value: overview.summary.completedScans },
            { Metric: 'Failed Scans', Value: overview.summary.failedScans },
            { Metric: 'Total Findings', Value: overview.summary.totalFindings },
            { Metric: 'Critical Findings', Value: overview.summary.criticalFindings },
            { Metric: 'High Findings', Value: overview.summary.highFindings },
            { Metric: 'Response Requests', Value: overview.summary.responseRequests },
            { Metric: 'Approved Responses', Value: overview.summary.approvedResponses },
            { Metric: 'Executed Responses', Value: overview.summary.executedResponses },
          ],
        };

        if (selectedSections.length === 0) {
          data = Object.values(executiveSections).flatMap(fn => fn());
        } else {
          data = selectedSections
            .filter(s => executiveSections[s])
            .flatMap(s => executiveSections[s]());
        }
        filename = `executive_summary_${new Date().toISOString().split('T')[0]}.csv`;
        break;
      }
      default:
        return res.status(400).json({ success: false, error: `Unknown export type: ${type}` });
    }

    if (data.length === 0) {
      data = [{ Message: 'No data available for selected time range' }];
    }

    const csv = [
      Object.keys(data[0]).join(','),
      ...data.map(row => Object.values(row).map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (error) {
    next(error);
  }
};

exports.exportReportPDF = async (req, res, next) => {
  try {
    const { reportType, range, hours, from, to, format, sections: sectionsStr } = req.query;
    
    if (!reportType) {
      return res.status(400).json({ success: false, error: 'Report type is required' });
    }

    let selectedSections = [];
    if (sectionsStr) {
      try {
        selectedSections = JSON.parse(sectionsStr);
        if (!Array.isArray(selectedSections)) {
          selectedSections = [];
        }
      } catch (e) {
        selectedSections = [];
      }
    }

    const filters = parseFilters(req);
    filters.range = range;
    filters.hours = hours ? parseInt(hours, 10) : undefined;
    filters.from = from;
    filters.to = to;

    const overview = await analyticsService.getExecutiveOverview(filters);
    
    const report = {
      title: reportType === 'executive' ? 'Executive SOC Summary' : 
             reportType === 'alerts' ? 'Alert Analysis Report' :
             reportType === 'incidents' ? 'Incident Management Report' :
             reportType === 'threat_intel' ? 'Threat Intelligence Report' :
             reportType === 'devices' ? 'Device Security Report' :
             reportType === 'scans' ? 'Scan Performance Report' :
             'Analytics Report',
      generatedAt: new Date().toISOString(),
      timeWindow: range || '24h',
      filters: { range, hours, from, to },
      summary: overview.summary,
      kpis: overview.kpis,
      trends: overview.trends,
      distributions: overview.distributions,
      riskSummary: overview.riskSummary,
      generatedBy: req.user?.email || req.user?.userId || 'system',
    };

    if (format === 'pdf') {
      const PDFDocument = require('pdfkit');
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${report.title.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf"`);
      
      doc.pipe(res);
      
      doc.fontSize(20).text(report.title, { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).text(`Generated: ${new Date(report.generatedAt).toLocaleString()}`, { align: 'right' });
      doc.text(`Time Window: ${report.timeWindow}`, { align: 'right' });
      doc.moveDown();

      const pdfSections = {
        'Executive Summary': () => {
          doc.fontSize(14).text('Executive Summary', { underline: true });
          doc.moveDown(0.5);
          Object.entries(report.summary).forEach(([key, value]) => {
            doc.fontSize(10).text(`${key}: ${value}`);
          });
          doc.moveDown();
        },
        'Key Performance Indicators': () => {
          doc.fontSize(14).text('Key Performance Indicators', { underline: true });
          doc.moveDown(0.5);
          Object.entries(report.kpis).forEach(([key, value]) => {
            doc.fontSize(10).text(`${key}: ${value}`);
          });
          doc.moveDown();
        },
        'Trends (Daily)': () => {
          doc.fontSize(14).text('Trends (Daily)', { underline: true });
          doc.moveDown(0.5);
          Object.entries(report.trends).forEach(([key, value]) => {
            doc.fontSize(10).text(`${key}: ${value.length} data points`);
          });
          doc.moveDown();
        },
        'Distributions': () => {
          doc.fontSize(14).text('Distributions', { underline: true });
          doc.moveDown(0.5);
          Object.entries(report.distributions).forEach(([key, value]) => {
            doc.fontSize(10).text(`${key}: ${JSON.stringify(value)}`);
          });
          doc.moveDown();
        },
        'Risk Summary': () => {
          doc.fontSize(14).text('Risk Summary', { underline: true });
          doc.moveDown(0.5);
          Object.entries(report.riskSummary).forEach(([key, value]) => {
            doc.fontSize(10).text(`${key}: ${JSON.stringify(value)}`);
          });
          doc.moveDown();
        },
      };

      doc.fontSize(20).text(report.title, { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).text(`Generated: ${new Date(report.generatedAt).toLocaleString()}`, { align: 'right' });
      doc.text(`Time Window: ${report.timeWindow}`, { align: 'right' });
      doc.moveDown();

      if (selectedSections.length === 0) {
        Object.values(pdfSections).forEach(fn => fn());
      } else {
        selectedSections
          .filter(s => pdfSections[s])
          .forEach(s => pdfSections[s]());
      }
      
      doc.end();
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${report.title.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.json"`);
      res.json(report);
    }
  } catch (error) {
    next(error);
  }
};

const db = require('../db');

function getOrgId(req) {
  return req.user?.organizationId || req.user?.orgId || req.query.organizationId || 'default';
}

exports.getReportHistory = async (req, res, next) => {
  try {
    const organizationId = getOrgId(req);
    const userId = req.user?.userId || 'system';
    const { page = 1, limit = 20, reportType } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const limitVal = Math.min(parseInt(limit), 100);

    let whereClause = 'WHERE organization_id = $1';
    const params = [organizationId];
    let paramIndex = 2;

    if (reportType) {
      whereClause += ` AND report_type = $${paramIndex}`;
      params.push(reportType);
      paramIndex++;
    }

    whereClause += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limitVal, offset);

    const countQuery = `SELECT COUNT(*) as total FROM report_history ${whereClause.replace('ORDER BY created_at DESC LIMIT $' + paramIndex + ' OFFSET $' + (paramIndex + 1), '')}`;
    const countResult = await db.query(countQuery, params.slice(0, -2));
    const total = parseInt(countResult.rows[0]?.total || 0);

    const dataQuery = `SELECT id, organization_id, user_id, report_type, date_range, filters, sections, format, status, generated_at, downloaded_at, created_at, updated_at FROM report_history ${whereClause}`;
    const dataResult = await db.query(dataQuery, params);

    logAudit('ANALYTICS_REPORT_HISTORY_LIST', 'SUCCESS', userId, {
      organizationId,
      page: parseInt(page),
      limit: limitVal,
      total,
    });

    res.json({
      success: true,
      data: dataResult.rows,
      pagination: {
        page: parseInt(page),
        limit: limitVal,
        total,
        totalPages: Math.ceil(total / limitVal),
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getReportHistoryById = async (req, res, next) => {
  try {
    const organizationId = getOrgId(req);
    const userId = req.user?.userId || 'system';
    const { id } = req.params;

    const result = await db.query(
      'SELECT id, organization_id, user_id, report_type, date_range, filters, sections, format, status, report_data, generated_at, downloaded_at, created_at, updated_at FROM report_history WHERE id = $1 AND organization_id = $2',
      [id, organizationId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Report not found' });
    }

    const report = result.rows[0];

    await db.query(
      'UPDATE report_history SET downloaded_at = NOW() WHERE id = $1',
      [id]
    );

    logAudit('ANALYTICS_REPORT_HISTORY_VIEW', 'SUCCESS', userId, {
      organizationId,
      reportId: id,
      reportType: report.report_type,
    });

    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

exports.createReportHistory = async (req, res, next) => {
  try {
    const organizationId = getOrgId(req);
    const userId = req.user?.userId || 'system';
    const { reportType, dateRange, filters, sections, format, reportData } = req.body;

    if (!reportType || !dateRange) {
      return res.status(400).json({ success: false, error: 'reportType and dateRange are required' });
    }

    const result = await db.query(
      `INSERT INTO report_history (organization_id, user_id, report_type, date_range, filters, sections, format, report_data)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, organization_id, user_id, report_type, date_range, filters, sections, format, status, generated_at, created_at`,
      [organizationId, userId, reportType, dateRange, JSON.stringify(filters || {}), JSON.stringify(sections || []), format || 'json', JSON.stringify(reportData || {})]
    );

    const report = result.rows[0];

    logAudit('ANALYTICS_REPORT_HISTORY_CREATE', 'SUCCESS', userId, {
      organizationId,
      reportId: report.id,
      reportType,
      dateRange,
    });

    res.status(201).json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

exports.deleteReportHistory = async (req, res, next) => {
  try {
    const organizationId = getOrgId(req);
    const userId = req.user?.userId || 'system';
    const { id } = req.params;

    const result = await db.query(
      'DELETE FROM report_history WHERE id = $1 AND organization_id = $2 RETURNING id',
      [id, organizationId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Report not found' });
    }

    logAudit('ANALYTICS_REPORT_HISTORY_DELETE', 'SUCCESS', userId, {
      organizationId,
      reportId: id,
    });

    res.json({ success: true, data: { message: 'Report history deleted' } });
  } catch (error) {
    next(error);
  }
};