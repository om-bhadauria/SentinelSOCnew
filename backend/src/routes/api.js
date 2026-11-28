const express = require('express');
const { apiLimiter, authLimiter } = require('../middlewares/rateLimiter');
const { scanUrlValidator, loginValidator, registerValidator, activityValidator, deviceRegistrationValidator } = require('../middlewares/validators');
const authController = require('../controllers/authController');
const scanController = require('../controllers/scanController');
const activityController = require('../controllers/activityController');
const alertController = require('../controllers/alertController');
const deviceController = require('../controllers/deviceController');
const incidentController = require('../controllers/incidentController');
const dashboardController = require('../controllers/dashboardController');
const threatIntelController = require('../controllers/threatIntelController');
const evidenceController = require('../controllers/evidenceController');
const playbookController = require('../controllers/playbookController');
const responseRequestController = require('../controllers/responseRequestController');
const analyticsController = require('../controllers/analyticsController');
const { authenticate, requireAdmin } = require('../middlewares/auth');

const router = express.Router();

router.use(apiLimiter);

// Public routes
router.post('/login', authLimiter, loginValidator, (req, res, next) => authController.login(req, res, next));
router.post('/register', authLimiter, registerValidator, (req, res, next) => authController.register(req, res, next));
router.get('/me', authenticate, (req, res, next) => authController.me(req, res, next));
router.post('/device/register', authenticate, deviceRegistrationValidator, (req, res, next) => deviceController.registerDevice(req, res, next));

// Protected endpoints
router.post('/scan/url', authenticate, scanUrlValidator, scanController.scanUrl);
router.get('/scan-result/:id', authenticate, scanController.getScanResult);

// Device Management
router.post('/device/heartbeat/:deviceId', authenticate, deviceController.receiveHeartbeat);
router.get('/devices', authenticate, deviceController.listDevices);
router.get('/devices/stats', authenticate, deviceController.getDeviceStats);
router.get('/devices/types', authenticate, deviceController.getDeviceTypes);
router.get('/devices/:id', authenticate, deviceController.getDevice);
router.patch('/devices/:id', authenticate, deviceController.updateDevice);
router.post('/devices/:id/deactivate', authenticate, deviceController.deactivateDevice);
router.get('/devices/:id/alerts', authenticate, deviceController.getDeviceAlerts);
router.get('/devices/:id/incidents', authenticate, deviceController.getDeviceIncidents);
router.get('/devices/:id/scans', authenticate, deviceController.getDeviceScanHistory);
router.get('/devices/:id/risk', authenticate, deviceController.getDeviceRiskDetails);

// Scan Management
router.post('/scans', authenticate, scanController.createScan);
router.get('/scans', authenticate, scanController.listScans);
router.get('/scans/stats', authenticate, scanController.getScanStats);
router.get('/scans/types', authenticate, scanController.getScanTypes);
router.get('/scans/:id', authenticate, scanController.getScan);
router.get('/scans/:id/results', authenticate, scanController.getScanResults);
router.post('/scans/:id/cancel', authenticate, scanController.cancelScan);

// Scan Findings
router.get('/scan-findings', authenticate, scanController.listFindings);
router.patch('/scan-findings/:id/status', authenticate, scanController.updateFindingStatus);

// Scan Schedules
router.post('/scan-schedules', authenticate, scanController.createSchedule);
router.get('/scan-schedules', authenticate, scanController.listSchedules);
router.get('/scan-schedules/:id', authenticate, scanController.getSchedule);
router.patch('/scan-schedules/:id', authenticate, scanController.updateSchedule);
router.delete('/scan-schedules/:id', authenticate, scanController.deleteSchedule);

// Device-Scan Linkage
router.post('/device-scans', authenticate, scanController.linkDeviceScan);
router.post('/activity', authenticate, activityValidator, activityController.logActivity);
router.post('/simulate-attack', authenticate, activityController.simulateAttack);
router.post('/demo/run-scripted', authenticate, activityController.runScriptedDemo);
router.get('/demo/status', authenticate, activityController.getDemoStatus);
router.post('/demo/stop', authenticate, activityController.stopDemo);
router.get('/alerts', authenticate, alertController.getAlerts);
router.get('/alerts/stats', authenticate, alertController.getAlertStats);
router.get('/alerts/:id', authenticate, alertController.getAlert);
router.post('/alerts', authenticate, requireAdmin, alertController.createAlert);
router.patch('/alerts/:id/acknowledge', authenticate, requireAdmin, alertController.acknowledgeAlert);
router.patch('/alerts/:id/resolve', authenticate, requireAdmin, alertController.resolveAlert);
router.patch('/alerts/:id/dismiss', authenticate, requireAdmin, alertController.dismissAlert);
router.get('/users/:id/risks', activityController.getUserRisks);

// Incident Management
router.get('/incidents', authenticate, incidentController.listIncidents);
router.get('/incidents/stats', authenticate, incidentController.getIncidentStats);
router.get('/incidents/:id', authenticate, incidentController.getIncident);
router.post('/incidents', authenticate, incidentController.createIncident);
router.patch('/incidents/:id', authenticate, incidentController.updateIncident);
router.patch('/incidents/:id/status', authenticate, incidentController.updateIncidentStatus);
router.patch('/incidents/:id/assign', authenticate, incidentController.assignIncident);
router.post('/incidents/:id/notes', authenticate, incidentController.addIncidentNote);
router.get('/incidents/:id/timeline', authenticate, incidentController.getIncidentTimeline);
router.get('/incidents/:id/alerts', authenticate, incidentController.getIncidentAlerts);

// Incident Investigation - Evidence
router.get('/incidents/:id/evidence', authenticate, incidentController.getIncidentEvidence);
router.post('/incidents/:id/evidence', authenticate, incidentController.addIncidentEvidence);

// Incident Investigation - Priority & Resolution
router.patch('/incidents/:id/priority', authenticate, incidentController.updateIncidentPriority);
router.post('/incidents/:id/resolve', authenticate, incidentController.resolveIncident);
router.post('/incidents/:id/close', authenticate, incidentController.closeIncident);
router.get('/incidents/:id/investigation-stats', authenticate, incidentController.getIncidentInvestigationStats);

// Evidence Management (standalone)
router.get('/evidence/types', authenticate, evidenceController.getEvidenceTypes);
router.get('/incidents/:incidentId/evidence', authenticate, evidenceController.listEvidence);
router.get('/evidence/:id', authenticate, evidenceController.getEvidence);
router.post('/incidents/:incidentId/evidence', authenticate, evidenceController.addEvidence);
router.patch('/evidence/:id', authenticate, evidenceController.updateEvidence);
router.delete('/evidence/:id', authenticate, evidenceController.deleteEvidence);

// Response Playbooks
router.get('/playbooks', authenticate, playbookController.listPlaybooks);
router.get('/playbooks/categories', authenticate, playbookController.getPlaybookCategories);
router.get('/playbooks/:id', authenticate, playbookController.getPlaybook);
router.post('/playbooks', authenticate, requireAdmin, playbookController.createPlaybook);
router.patch('/playbooks/:id', authenticate, requireAdmin, playbookController.updatePlaybook);
router.delete('/playbooks/:id', authenticate, requireAdmin, playbookController.deletePlaybook);
router.post('/playbooks/:playbookId/execute', authenticate, playbookController.startPlaybookExecution);
router.post('/playbook-executions/:executionId/step', authenticate, playbookController.executePlaybookStep);
router.get('/playbook-executions', authenticate, playbookController.listPlaybookExecutions);
router.get('/playbook-executions/:id', authenticate, playbookController.getPlaybookExecution);

// Response Requests (Approval Workflow)
router.get('/response-requests', authenticate, responseRequestController.listResponseRequests);
router.get('/response-requests/:id', authenticate, responseRequestController.getResponseRequest);
router.post('/response-requests', authenticate, responseRequestController.createResponseRequest);
router.post('/response-requests/:id/approve', authenticate, requireAdmin, responseRequestController.approveResponseRequest);
router.post('/response-requests/:id/reject', authenticate, requireAdmin, responseRequestController.rejectResponseRequest);
router.post('/response-requests/:id/execute', authenticate, requireAdmin, responseRequestController.executeResponseRequest);
router.get('/response-requests/types/actions', authenticate, responseRequestController.getResponseActionTypes);
router.get('/response-requests/types/targets', authenticate, responseRequestController.getResponseTargetTypes);

// Dashboard
router.get('/dashboard/metrics', authenticate, dashboardController.getMetrics);
router.get('/dashboard/alerts', authenticate, dashboardController.getRecentAlerts);
router.get('/dashboard/incidents', authenticate, dashboardController.getRecentIncidents);
router.get('/dashboard/user-risks', authenticate, dashboardController.getUserRisks);
router.get('/dashboard/activity', authenticate, dashboardController.getActivityTimeline);
router.get('/dashboard/severity', authenticate, dashboardController.getSeverityDistribution);
router.get('/dashboard/incident-trends', authenticate, dashboardController.getIncidentTrends);
router.get('/dashboard/scan-stats', authenticate, dashboardController.getScanStats);
router.get('/dashboard/risk-summary', authenticate, dashboardController.getRiskSummary);
router.get('/dashboard/summary', authenticate, dashboardController.getDashboardSummary);

// Observability
const metricsController = require('../controllers/metricsController');
router.get('/metrics', (req, res) => metricsController.getMetrics(req, res));

// Incident Response
const responseController = require('../controllers/responseController');
router.post('/response/execute', [
   require('express-validator').check('action').notEmpty(),
   require('express-validator').check('payload').isObject()
], require('../middlewares/validators').handleValidationErrors, authenticate, requireAdmin, (req, res, next) => responseController.executeAction(req, res, next));
router.get('/response/audit', authenticate, requireAdmin, (req, res, next) => responseController.getAuditLogs(req, res, next));
router.get('/response/config', authenticate, requireAdmin, (req, res, next) => responseController.getConfig(req, res, next));
router.post('/response/config', authenticate, requireAdmin, (req, res, next) => responseController.updateConfig(req, res, next));

// Threat Intelligence
router.get('/threat-intel/indicators', authenticate, threatIntelController.getIndicators);
router.get('/threat-intel/indicators/stats', authenticate, threatIntelController.getIndicatorStats);
router.get('/threat-intel/indicators/search', authenticate, threatIntelController.checkIndicator);
router.get('/threat-intel/indicators/:id', authenticate, threatIntelController.getIndicator);
router.get('/threat-intel/indicators/value/:value', authenticate, threatIntelController.getIndicatorByValue);
router.post('/threat-intel/indicators', authenticate, requireAdmin, threatIntelController.createIndicator);
router.patch('/threat-intel/indicators/:id', authenticate, requireAdmin, threatIntelController.updateIndicator);
router.delete('/threat-intel/indicators/:id', authenticate, requireAdmin, threatIntelController.deleteIndicator);
router.post('/threat-intel/indicators/bulk', authenticate, requireAdmin, threatIntelController.bulkUpsert);
router.post('/threat-intel/indicators/:id/enrich', authenticate, requireAdmin, threatIntelController.enrichIndicator);
router.post('/threat-intel/indicators/check', authenticate, threatIntelController.checkIndicator);
router.post('/threat-intel/enrich-alert', authenticate, threatIntelController.enrichAlert);

router.get('/threat-intel/sources', authenticate, threatIntelController.getSources);
router.get('/threat-intel/sources/:name', authenticate, threatIntelController.getSource);
router.post('/threat-intel/sources', authenticate, requireAdmin, threatIntelController.createSource);
router.patch('/threat-intel/sources/:name', authenticate, requireAdmin, threatIntelController.updateSource);

router.get('/threat-intel/ingestion-logs', authenticate, threatIntelController.getIngestionLogs);
router.get('/threat-intel/indicators/:id/enrichment-logs', authenticate, threatIntelController.getEnrichmentLogs);

router.post('/threat-intel/enrich', authenticate, requireAdmin, threatIntelController.triggerEnrichment);
router.post('/threat-intel/refresh-feed', authenticate, requireAdmin, threatIntelController.triggerFeedRefresh);
router.post('/threat-intel/cleanup', authenticate, requireAdmin, threatIntelController.cleanupStale);

// Healthcheck endpoint
router.get('/healthz', (req, res) => res.json({ status: 'ok' }));

// Analytics & Reporting
router.get('/analytics/executive', authenticate, analyticsController.getExecutiveOverview);
router.get('/analytics/events', authenticate, analyticsController.getSecurityEventsAnalytics);
router.get('/analytics/alerts', authenticate, analyticsController.getAlertAnalytics);
router.get('/analytics/incidents', authenticate, analyticsController.getIncidentAnalytics);
router.get('/analytics/threat-intel', authenticate, analyticsController.getThreatIntelAnalytics);
router.get('/analytics/devices', authenticate, analyticsController.getDeviceAnalytics);
router.get('/analytics/scans', authenticate, analyticsController.getScanAnalytics);
router.get('/analytics/response-investigation', authenticate, analyticsController.getResponseInvestigationAnalytics);
router.get('/analytics/risk-summary', authenticate, analyticsController.getRiskSummary);
router.get('/analytics/time-ranges', authenticate, analyticsController.getTimeRangePresets);
router.get('/analytics/trend-comparison', authenticate, analyticsController.getTrendComparison);
router.get('/analytics/top-metrics', authenticate, analyticsController.getTopMetrics);
router.get('/analytics/export/csv', authenticate, analyticsController.exportAnalyticsCSV);
router.get('/analytics/export/pdf', authenticate, analyticsController.exportReportPDF);
router.get('/analytics/export/report', authenticate, analyticsController.exportReportPDF);

router.get('/analytics/report-history', authenticate, analyticsController.getReportHistory);
router.get('/analytics/report-history/:id', authenticate, analyticsController.getReportHistoryById);
router.post('/analytics/report-history', authenticate, analyticsController.createReportHistory);
router.delete('/analytics/report-history/:id', authenticate, analyticsController.deleteReportHistory);

module.exports = router;
