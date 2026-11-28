const scanService = require('../services/scanService');
const deviceService = require('../services/deviceService');
const logger = require('../utils/logger');
const { logAudit } = require('../utils/auditLogger');
const crypto = require('crypto');
const db = require('../db');

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || DEFAULT_PAGE);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || DEFAULT_LIMIT));
  return { page, limit };
}

exports.scanUrl = async (req, res, next) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ success: false, error: 'URL is required' });
    }

    const scanData = {
      scan_type: 'url',
      target_config: { url }
    };

    const triggeredBy = req.user?.userId || req.user?.email || 'system';
    const result = await scanService.createScanJob(scanData, triggeredBy, 'manual');

    res.status(202).json({
      success: true,
      data: {
        job_id: result.scanJobId,
        status: 'pending',
        message: 'Scan job enqueued successfully'
      }
    });
  } catch (err) {
    logger.error('Failed to create URL scan', err);
    next(err);
  }
};

exports.createScan = async (req, res, next) => {
  try {
    const { scan_type, target_config } = req.body;
    
    if (!scan_type || !target_config) {
      return res.status(400).json({ success: false, error: 'scan_type and target_config are required' });
    }

    if (!['url', 'file_hash', 'domain', 'ip', 'endpoint'].includes(scan_type)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Invalid scan_type. Must be one of: url, file_hash, domain, ip, endpoint' 
      });
    }

    // Validate target_config based on scan_type
    if (scan_type === 'url' && !target_config.url && !target_config.target) {
      return res.status(400).json({ success: false, error: 'url or target is required for URL scan' });
    }
    if (scan_type === 'file_hash' && !target_config.hash && !target_config.target) {
      return res.status(400).json({ success: false, error: 'hash or target is required for file hash scan' });
    }
    if (scan_type === 'domain' && !target_config.domain && !target_config.target) {
      return res.status(400).json({ success: false, error: 'domain or target is required for domain scan' });
    }
    if (scan_type === 'ip' && !target_config.ip && !target_config.target) {
      return res.status(400).json({ success: false, error: 'ip or target is required for IP scan' });
    }
    if (scan_type === 'endpoint' && !target_config.device_id) {
      return res.status(400).json({ success: false, error: 'device_id is required for endpoint scan' });
    }

    // For endpoint scans, verify device exists
    if (scan_type === 'endpoint') {
      const device = await deviceService.getDevice(target_config.device_id);
      if (!device) {
        return res.status(404).json({ success: false, error: 'Device not found' });
      }
    }

    const scanData = { scan_type, target_config };
    const triggeredBy = req.user?.userId || req.user?.email || 'system';
    const result = await scanService.createScanJob(scanData, triggeredBy, 'manual');

    res.status(202).json({
      success: true,
      data: {
        job_id: result.scanJobId,
        execution_id: result.executionId,
        status: 'pending',
        message: 'Scan job created and queued successfully'
      }
    });
  } catch (err) {
    logger.error('Failed to create scan', err);
    next(err);
  }
};

exports.listScans = async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query);
    
    const filters = {
      status: req.query.status,
      scan_type: req.query.scan_type,
      search: req.query.search,
      from: req.query.from,
      to: req.query.to,
      sort: req.query.sort || 'created_at',
      order: req.query.order
    };

    const result = await scanService.listScanJobs(filters, { page, limit });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logger.error('Failed to list scans', error);
    next(error);
  }
};

exports.getScan = async (req, res, next) => {
  try {
    const { id } = req.params;
    const job = await scanService.getScanJob(id);

    if (!job) {
      return res.status(404).json({ success: false, error: 'Scan job not found' });
    }

    res.json({ success: true, data: job });
  } catch (error) {
    logger.error('Failed to get scan', error);
    next(error);
  }
};

exports.getScanResult = async (req, res, next) => {
  try {
    const { id } = req.params;
    const results = await scanService.getScanResults(id);

    if (!results) {
      return res.status(404).json({ success: false, error: 'Scan job not found' });
    }

    res.json({ success: true, data: results });
  } catch (error) {
    logger.error('Failed to get scan results', error);
    next(error);
  }
};

exports.getScanResults = async (req, res, next) => {
  try {
    const { id } = req.params;
    const results = await scanService.getScanResults(id);

    if (!results) {
      return res.status(404).json({ success: false, error: 'Scan job not found' });
    }

    res.json({ success: true, data: results });
  } catch (error) {
    logger.error('Failed to get scan results', error);
    next(error);
  }
};

exports.cancelScan = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cancelledBy = req.user?.userId || req.user?.email || 'system';

    await scanService.cancelScanJob(id, cancelledBy);

    res.json({ success: true, message: 'Scan cancelled successfully' });
  } catch (error) {
    logger.error('Failed to cancel scan', error);
    if (error.message.includes('Cannot cancel')) {
      return res.status(400).json({ success: false, error: error.message });
    }
    next(error);
  }
};

exports.getScanTypes = async (req, res, next) => {
  try {
    const types = ['url', 'file_hash', 'domain', 'ip', 'endpoint'];
    res.json({ success: true, data: types });
  } catch (error) {
    next(error);
  }
};

// Scan Findings
exports.listFindings = async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query);
    
    const filters = {
      severity: req.query.severity,
      status: req.query.status,
      finding_type: req.query.finding_type,
      scan_job_id: req.query.scan_job_id,
      target_type: req.query.target_type,
      search: req.query.search,
      sort: req.query.sort || 'first_seen',
      order: req.query.order
    };

    const result = await scanService.listFindings(filters, { page, limit });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logger.error('Failed to list findings', error);
    next(error);
  }
};

exports.updateFindingStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const updatedBy = req.user?.userId || req.user?.email || 'system';

    if (!status) {
      return res.status(400).json({ success: false, error: 'status is required' });
    }

    const finding = await scanService.updateFindingStatus(id, status, updatedBy);

    if (!finding) {
      return res.status(404).json({ success: false, error: 'Finding not found' });
    }

    res.json({ success: true, data: finding });
  } catch (error) {
    logger.error('Failed to update finding status', error);
    if (error.message.includes('Invalid status')) {
      return res.status(400).json({ success: false, error: error.message });
    }
    next(error);
  }
};

// Scan Schedules
exports.createSchedule = async (req, res, next) => {
  try {
    const { name, description, scan_type, target_config, schedule_cron, timezone, enabled, priority, organization_id } = req.body;

    if (!name || !scan_type || !target_config) {
      return res.status(400).json({ success: false, error: 'name, scan_type, and target_config are required' });
    }

    if (!['url', 'file_hash', 'domain', 'ip', 'endpoint'].includes(scan_type)) {
      return res.status(400).json({ success: false, error: 'Invalid scan_type' });
    }

    if (schedule_cron && !isValidCron(schedule_cron)) {
      return res.status(400).json({ success: false, error: 'Invalid cron expression' });
    }

    const scheduleData = {
      name,
      description,
      scan_type,
      target_config,
      schedule_cron,
      timezone: timezone || 'UTC',
      enabled,
      priority: priority || 'normal',
      organization_id
    };

    const createdBy = req.user?.userId || req.user?.email || 'system';
    const schedule = await scanService.createSchedule(scheduleData, createdBy);

    res.status(201).json({ success: true, data: schedule });
  } catch (error) {
    logger.error('Failed to create scan schedule', error);
    next(error);
  }
};

exports.listSchedules = async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query);
    
    const filters = {
      enabled: req.query.enabled !== undefined ? req.query.enabled === 'true' : undefined,
      scan_type: req.query.scan_type,
      created_by: req.query.created_by,
      search: req.query.search
    };

    const result = await scanService.listSchedules(filters, { page, limit });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logger.error('Failed to list schedules', error);
    next(error);
  }
};

exports.getSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const schedule = await scanService.getSchedule(id);

    if (!schedule) {
      return res.status(404).json({ success: false, error: 'Schedule not found' });
    }

    res.json({ success: true, data: schedule });
  } catch (error) {
    logger.error('Failed to get schedule', error);
    next(error);
  }
};

exports.updateSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const updatedBy = req.user?.userId || req.user?.email || 'system';

    if (updates.schedule_cron && !isValidCron(updates.schedule_cron)) {
      return res.status(400).json({ success: false, error: 'Invalid cron expression' });
    }

    const schedule = await scanService.updateSchedule(id, updates, updatedBy);

    if (!schedule) {
      return res.status(404).json({ success: false, error: 'Schedule not found' });
    }

    res.json({ success: true, data: schedule });
  } catch (error) {
    logger.error('Failed to update schedule', error);
    next(error);
  }
};

exports.deleteSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deletedBy = req.user?.userId || req.user?.email || 'system';

    await scanService.deleteSchedule(id, deletedBy);

    res.json({ success: true, message: 'Schedule deleted successfully' });
  } catch (error) {
    logger.error('Failed to delete schedule', error);
    next(error);
  }
};

// Scan Statistics
exports.getScanStats = async (req, res, next) => {
  try {
    const stats = await scanService.getScanStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    logger.error('Failed to get scan stats', error);
    next(error);
  }
};

// Device-Scan linkage
exports.linkDeviceScan = async (req, res, next) => {
  try {
    const { deviceId, scanJobId, scanType } = req.body;
    const initiatedBy = req.user?.userId || req.user?.email || 'system';

    if (!deviceId || !scanJobId || !scanType) {
      return res.status(400).json({ success: false, error: 'deviceId, scanJobId, and scanType are required' });
    }

    const device = await deviceService.getDevice(deviceId);
    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    const job = await scanService.getScanJob(scanJobId);
    if (!job) {
      return res.status(404).json({ success: false, error: 'Scan job not found' });
    }

    // Link device to scan
    if (db && db.query) {
      try {
        await db.query(`
          INSERT INTO device_scans (id, device_id, scan_job_id, scan_type, initiated_by)
          VALUES ($1, $2, $3, $4, $5)
        `, [crypto.randomUUID(), deviceId, scanJobId, scanType, initiatedBy]);
      } catch (err) {
        logger.warn('DB unavailable for device-scan linkage', err.message);
      }
    }

    logAudit('DEVICE_SCAN_LINKED', 'SUCCESS', initiatedBy, { deviceId, scanJobId, scanType });
    res.json({ success: true, message: 'Device linked to scan' });
  } catch (error) {
    logger.error('Failed to link device to scan', error);
    next(error);
  }
};

function isValidCron(cron) {
  // Basic cron validation - 5 or 6 fields
  const parts = cron.trim().split(/\s+/);
  return parts.length >= 5 && parts.length <= 6;
}