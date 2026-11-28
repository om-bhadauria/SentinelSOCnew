const responseService = require('../services/responseService');
const logger = require('../utils/logger');

exports.executeAction = async (req, res) => {
  try {
    const { action, payload } = req.body;
    
    // Validate action name
    const validActions = [
      'block_login', 
      'quarantine_device', 
      'revoke_tokens', 
      'send_admin_notification',
      'warn_user',
      'notify_email',
      'log_event',
      'lift_user_block',
      'lift_device_quarantine'
    ];
    
    if (!validActions.includes(action)) {
      return res.status(400).json({ 
        success: false, 
        error: `Invalid action: ${action}. Valid actions: ${validActions.join(', ')}` 
      });
    }

    // Validate required payload fields
    if (['block_login', 'revoke_tokens', 'lift_user_block'].includes(action) && !payload?.userId) {
      return res.status(400).json({ success: false, error: 'userId is required for this action' });
    }
    if (['quarantine_device', 'lift_device_quarantine'].includes(action) && !payload?.deviceId) {
      return res.status(400).json({ success: false, error: 'deviceId is required for this action' });
    }

    // Manual trigger via API
    const result = await responseService.executeAction(action, payload, false);
    
    const isDryRun = result?.isDryRun === true;
    const message = isDryRun 
      ? `Action ${action} simulated (dry-run mode)`
      : `Action ${action} executed successfully`;
    
    res.json({
      success: true,
      message,
      dryRun: isDryRun,
      details: result
    });
  } catch (error) {
    logger.error('Failed to execute incident response action', error);
    res.status(400).json({ success: false, error: error.message });
  }
};

exports.getConfig = async (req, res, next) => {
    try {
        res.json(responseService.getConfig());
    } catch (e) {
        next(e);
    }
};

exports.updateConfig = async (req, res, next) => {
    try {
        const result = responseService.updateConfig(req.body);
        res.json({ success: true, config: result });
    } catch (e) {
        next(e);
    }
};

exports.getAuditLogs = async (req, res, next) => {
  try {
    const logs = responseService.getAuditLogs();
    res.json(logs);
  } catch (error) {
    next(error);
  }
};
