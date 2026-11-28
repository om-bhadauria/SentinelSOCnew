const deviceService = require('../services/deviceService');
const logger = require('../utils/logger');

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || DEFAULT_PAGE);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || DEFAULT_LIMIT));
  return { page, limit };
}

exports.registerDevice = async (req, res, next) => {
  try {
    const { userId, deviceId, deviceMetadata } = req.body;
    let { ip } = req.body;
    
    if (!ip) ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;

    const result = await deviceService.registerAndEvaluate(userId, deviceId, deviceMetadata || {}, ip);

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logger.error('Failed to register device', error);
    next(error);
  }
};

exports.receiveHeartbeat = async (req, res, next) => {
  try {
    const { deviceId } = req.params;
    const { ip, metadata } = req.body;

    if (!deviceId) {
      return res.status(400).json({ success: false, error: 'deviceId is required' });
    }

    const result = await deviceService.receiveHeartbeat(deviceId, ip, metadata || {});

    if (result.error) {
      return res.status(404).json({ success: false, error: result.error });
    }

    res.json(result);
  } catch (error) {
    logger.error('Failed to process heartbeat', error);
    next(error);
  }
};

exports.listDevices = async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query);
    
    const filters = {
      status: req.query.status,
      health_status: req.query.health_status,
      device_type: req.query.device_type,
      user_id: req.query.user_id,
      organization_id: req.query.organization_id,
      search: req.query.search,
      min_risk_score: req.query.min_risk_score ? parseFloat(req.query.min_risk_score) : undefined,
      max_risk_score: req.query.max_risk_score ? parseFloat(req.query.max_risk_score) : undefined,
      sort: req.query.sort || 'last_seen',
      order: req.query.order
    };

    const result = await deviceService.listDevices(filters, { page, limit });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logger.error('Failed to list devices', error);
    next(error);
  }
};

exports.getDevice = async (req, res, next) => {
  try {
    const { id } = req.params;
    const device = await deviceService.getDevice(id);

    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    res.json({ success: true, data: device });
  } catch (error) {
    logger.error('Failed to get device', error);
    next(error);
  }
};

exports.updateDevice = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const device = await deviceService.updateDevice(id, updates, req.user?.userId || req.user?.email || 'system');

    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    res.json({ success: true, data: device });
  } catch (error) {
    logger.error('Failed to update device', error);
    next(error);
  }
};

exports.deactivateDevice = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deactivatedBy = req.user?.userId || req.user?.email || 'system';

    const device = await deviceService.deactivateDevice(id, deactivatedBy);

    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    res.json({ success: true, data: device });
  } catch (error) {
    logger.error('Failed to deactivate device', error);
    next(error);
  }
};

exports.getDeviceStats = async (req, res, next) => {
  try {
    const stats = await deviceService.getDeviceStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    logger.error('Failed to get device stats', error);
    next(error);
  }
};

exports.getDeviceAlerts = async (req, res, next) => {
  try {
    const { id } = req.params;
    const alerts = await deviceService.getDeviceAlerts(id);

    res.json({ success: true, count: alerts.length, data: alerts });
  } catch (error) {
    logger.error('Failed to get device alerts', error);
    next(error);
  }
};

exports.getDeviceIncidents = async (req, res, next) => {
  try {
    const { id } = req.params;
    const incidents = await deviceService.getDeviceIncidents(id);

    res.json({ success: true, count: incidents.length, data: incidents });
  } catch (error) {
    logger.error('Failed to get device incidents', error);
    next(error);
  }
};

exports.getDeviceScanHistory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const scans = await deviceService.getDeviceScanHistory(id);

    res.json({ success: true, count: scans.length, data: scans });
  } catch (error) {
    logger.error('Failed to get device scan history', error);
    next(error);
  }
};

exports.getDeviceRiskDetails = async (req, res, next) => {
  try {
    const { id } = req.params;
    const riskDetails = await deviceService.getDeviceRiskDetails(id);

    if (!riskDetails) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    res.json({ success: true, data: riskDetails });
  } catch (error) {
    logger.error('Failed to get device risk details', error);
    next(error);
  }
};

exports.getDeviceTypes = async (req, res, next) => {
  try {
    const types = ['windows', 'linux', 'macos', 'server', 'workstation', 'vm', 'cloud', 'unknown'];
    res.json({ success: true, data: types });
  } catch (error) {
    next(error);
  }
};