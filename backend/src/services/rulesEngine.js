const logger = require('../utils/logger');
const responseService = require('./responseService');
const metricsService = require('./metricsService');
const { logAudit } = require('../utils/auditLogger');
const mongoose = require('mongoose');
const db = require('../db');
const crypto = require('crypto');
let IncidentModel = null;
try { IncidentModel = require('../models/Incident'); } catch (err) { logger.debug('Incident model not available:', err.message); }

const threatIntelService = require('./threatIntelService');

// In-memory fallback for alerts when DB is unavailable
const memoryAlerts = [];

function _logDbError(operation, err) {
  const errorMeta = {
    operation,
    message: err.message,
    code: err.code,
    detail: err.detail,
    hint: err.hint,
    table: err.table,
    column: err.column,
    constraint: err.constraint,
    severity: err.severity,
    position: err.position,
    internalQuery: err.internalQuery,
    where: err.where,
    schema: err.schema,
    file: err.file,
    line: err.line,
    routine: err.routine,
  };
  logger.error(`RulesEngine DB error in ${operation}:`, errorMeta);
}

// Pluggable Rule Engine configuration (JSON format)
const path = require('path');
const fs = require('fs');
let rulesConfig = [];
try {
  rulesConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/rules.json'), 'utf-8'));
} catch (e) {
  logger.warn("Failed to load rules.json, using empty ruleset.");
}

// Alert type mapping from rule conditions
const ALERT_TYPE_MAP = {
  phish_click: 'phishing_attempt',
  new_device: 'new_device_login',
  failed_login: 'credential_stuffing',
  behavior_anomaly: 'anomalous_behavior',
  large_download: 'data_exfiltration',
  malicious_url_scanned: 'malicious_url',
  high_risk_device_alert: 'high_risk_device',
  successful_login: 'successful_login',
};

class CorrelatorEngine {
  constructor() {
    this.incidents = [];
    this.eventWindow = new Map(); // userId -> array of events
    this.SLIDING_WINDOW_MS = 60 * 60 * 1000; // 60 mins
    this.io = null;
    // Track recent alerts per user for deduplication
    this.recentAlerts = new Map(); // userId -> Map<ruleId, { alertId, timestamp }>
    this.ALERT_DEDUP_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
    // Track alerts created by this correlator instance
    this.correlatorAlerts = [];
  }

  setSocketIo(ioInstance) {
    this.io = ioInstance;
    logger.info("Socket.io attached to Correlator Engine.");
  }

  async getAlerts() {
    // Return only alerts created by this correlator instance
    // Database alerts are managed by alertController
    return this.correlatorAlerts.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  async evaluate(rawEvent) {
    logger.debug(`Correlator processing: ${rawEvent.type}`);
    const now = Date.now();
    
    if (this.io) {
        this.io.emit('raw_event', { ...rawEvent, system_time: now });
    }

    // Normalize event into a standard format for the rule engine
    let user = 'anonymous';
    let action = rawEvent.type.toLowerCase();
    const eventId = `evt-${now}-${Math.random().toString(36).substr(2, 5)}`;

    // Extract indicators from the raw event for threat intelligence lookup
    const extractedIndicators = this._extractIndicators(rawEvent);
    
    // Check extracted indicators against threat intelligence
    let threatIntelMatches = [];
    for (const indicator of extractedIndicators) {
      const match = await threatIntelService.checkIndicator(indicator.value);
      if (match) {
        threatIntelMatches.push({ indicator: indicator.value, type: indicator.type, match });
      }
    }

    if (rawEvent.type === 'LOGIN_ATTEMPT') {
      user = rawEvent.payload.userId || user;
      action = rawEvent.payload.success ? 'successful_login' : 'failed_login';
    } else if (rawEvent.type === 'USER_ACTIVITY') {
      user = rawEvent.payload.userId || user;
      action = rawEvent.payload.eventType.toLowerCase();
    } else if (rawEvent.type === 'MALICIOUS_URL_SCANNED') {
      action = 'malicious_url_scanned';
    } else if (rawEvent.type === 'HIGH_RISK_DEVICE') {
      user = rawEvent.payload.userId || user;
      action = 'high_risk_device_alert';
    } else if (rawEvent.type === 'BEHAVIOR_ANOMALY') {
      user = rawEvent.payload.userId || user;
      action = 'behavior_anomaly';
    }

    if (!user) return;

    // Append to sliding window
    const history = this.eventWindow.get(user) || [];
    history.push({ id: eventId, action, time: now, raw: rawEvent, threatIntelMatches });
    
    // Prune old events outside window
    const prunedHistory = history.filter(e => now - e.time <= this.SLIDING_WINDOW_MS);
    this.eventWindow.set(user, prunedHistory);

    await this._runRules(user, prunedHistory);
  }

  _extractIndicators(rawEvent) {
    const indicators = [];
    const payload = rawEvent.payload || {};
    const metadata = payload.metadata || {};

    // Extract IP addresses
    const ip = metadata.ip || payload.ip || payload.source_ip;
    if (ip) {
      indicators.push({ value: ip, type: ip.includes(':') ? 'ipv6' : 'ipv4', source: 'event_metadata' });
    }

    // Extract URLs
    const url = metadata.url || payload.url || payload.target_url;
    if (url) {
      indicators.push({ value: url, type: 'url', source: 'event_metadata' });
    }

    // Extract domains
    const domain = metadata.domain || payload.domain || payload.target_domain;
    if (domain) {
      indicators.push({ value: domain, type: 'domain', source: 'event_metadata' });
    }

    // Extract file hashes
    const hash = metadata.hash || payload.hash || payload.file_hash;
    if (hash) {
      indicators.push({ value: hash, type: 'hash', source: 'event_metadata' });
    }

    // Extract URLs from description/description fields
    const text = payload.description || payload.message || '';
    const urlMatches = text.match(/https?:\/\/[^\s]+/g);
    if (urlMatches) {
      for (const url of urlMatches) {
        indicators.push({ value: url, type: 'url', source: 'event_description' });
      }
    }

    return indicators;
  }

  async _runRules(user, history) {
    let totalScore = 0.0;
    const triggers = [];
    const recommended_actions = new Set();
    const involvedEvents = history.map(h => h.id);
    const generatedAlerts = []; // Track alerts generated in this evaluation

    // Collect all threat intel matches from history
    const allThreatIntelMatches = [];
    for (const event of history) {
      if (event.threatIntelMatches && event.threatIntelMatches.length > 0) {
        allThreatIntelMatches.push(...event.threatIntelMatches);
      }
    }

    // Calculate threat intelligence score
    let threatIntelScore = 0;
    const threatIntelTriggers = [];
    for (const match of allThreatIntelMatches) {
      const threatScore = match.match.threat_score || 0;
      const confidence = match.match.confidence || 50;
      // Weight by confidence
      threatIntelScore += (threatScore / 100) * (confidence / 100) * 0.5; // Max 0.5 from threat intel
      threatIntelTriggers.push({
        rule: `threat_intel_${match.match.indicator.type}`,
        weight: (threatScore / 100) * (confidence / 100) * 0.5,
        matched_events: [match.indicator],
        threat_intel: {
          indicator: match.indicator,
          threat_score: match.match.threat_score,
          severity: match.match.severity,
          category: match.match.category,
          source: match.match.source,
          confidence: match.match.confidence,
        },
      });
    }

    // Evaluate all pluggable JSON rules against the current window
    for (const rule of rulesConfig) {
      const requirements = {};
      rule.conditions.forEach(c => {
         requirements[c] = (requirements[c] || 0) + 1;
      });

      let ruleMatched = true;
      let matchedEvents = [];
      const historyCopy = [...history]; 
      
      for (const req in requirements) {
         const needed = requirements[req];
         const found = [];
         for(let i=0; i<historyCopy.length; i++) {
             if(historyCopy[i] && historyCopy[i].action === req) {
                 found.push(historyCopy[i].id);
                 historyCopy[i] = null; // consume event
                 if(found.length === needed) break;
             }
         }
         if (found.length < needed) {
             ruleMatched = false;
             break;
         } else {
             matchedEvents.push(...found);
         }
      }

      if (ruleMatched) {
        totalScore += rule.weight;
        triggers.push({
           rule: rule.id,
           weight: rule.weight,
           matched_events: matchedEvents
        });
        if (rule.recommended_actions) {
            rule.recommended_actions.forEach(a => recommended_actions.add(a));
        }
        // Create alert for this rule match
        const firstEvent = history.find(h => matchedEvents.includes(h.id));
        const alert = await this._createAlert(rule, user, matchedEvents, firstEvent?.raw);
        if (alert) {
          generatedAlerts.push(alert);
        }
      }
    }

    // Add threat intelligence triggers to main triggers
    triggers.push(...threatIntelTriggers);
    totalScore += threatIntelScore;

    // ML Enrichment Check (e.g. url_score from ML only increases score)
    let mlEnrichmentScore = 0;
    history.forEach(e => {
        const payload = e.raw.payload || {};
        const meta = payload.metadata || {};
        const mlScore = meta.ml_score || meta.url_score || meta.risk_score || payload.risk_score || 0;
        if (mlScore > 0 && typeof mlScore === 'number') {
            const boost = mlScore * 0.3; // max +0.3 boost
            if (boost > mlEnrichmentScore) {
                mlEnrichmentScore = boost;
            }
        }
    });

    if (mlEnrichmentScore > 0) {
        totalScore += mlEnrichmentScore;
        triggers.push({
            rule: "ml_enrichment",
            weight: parseFloat(mlEnrichmentScore.toFixed(2)),
            matched_events: involvedEvents 
        });
    }

    // Only generate incident if at least one rule matched (generatedAlerts.length > 0).
    // ML enrichment and threat intel only boost scores of rule-matched incidents.
    if (generatedAlerts.length > 0) {
      await this._generateIncident(user, totalScore, triggers, Array.from(recommended_actions), involvedEvents, generatedAlerts);
      this.eventWindow.set(user, []); 
    }
  }

  async _createAlert(rule, user, matchedEvents, rawEvent) {
    // Deduplication: Check if we already created this alert for this user/rule recently
    const userAlerts = this.recentAlerts.get(user) || new Map();
    const recentAlert = userAlerts.get(rule.id);
    const now = Date.now();
    
    if (recentAlert && (now - recentAlert.timestamp) < this.ALERT_DEDUP_WINDOW_MS) {
      logger.debug(`Deduplicated alert for rule ${rule.id}, user ${user}`);
      return null;
    }

    const alertType = ALERT_TYPE_MAP[rule.conditions[0]] || 'security_event';
    const severity = rule.weight >= 0.7 ? 'critical' : rule.weight >= 0.5 ? 'high' : 'medium';
    const alertId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    
    const sourceIp = rawEvent?.payload?.metadata?.ip || rawEvent?.payload?.ip || 'unknown';
    const targetUser = user;
    const system = rawEvent?.payload?.metadata?.device_id || rawEvent?.payload?.device_id || 'unknown';

    // Check for threat intelligence matches related to this alert
    const threatIntelMatches = [];
    if (rawEvent && rawEvent.threatIntelMatches) {
      for (const match of rawEvent.threatIntelMatches) {
        threatIntelMatches.push({
          indicator: match.indicator,
          threat_score: match.match.threat_score,
          severity: match.match.severity,
          category: match.match.category,
          source: match.match.source,
          confidence: match.match.confidence,
        });
      }
    }

    const alert = {
      id: alertId,
      type: alertType,
      severity,
      title: `Rule Match: ${rule.id}`,
      description: rule.description,
      source_ip: sourceIp,
      target_user: targetUser,
      system,
      status: 'active',
      created_at: nowIso,
      rule_id: rule.id,
      rule_weight: rule.weight,
      matched_events: matchedEvents,
      threat_intel_matches: threatIntelMatches,
    };

    // Merge threat_intel_matches into matched_events for persistence since threat_intel_matches column doesn't exist in live schema
    const matchedEventsForDb = threatIntelMatches.length > 0
      ? { events: matchedEvents, threat_intel_matches: threatIntelMatches }
      : matchedEvents;

    try {
      await db.query(`
        INSERT INTO alerts (id, type, severity, title, description, source_ip, target_user, system, status, created_at, rule_id, rule_weight, matched_events)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      `, [alertId, alert.type, alert.severity, alert.title, alert.description, alert.source_ip, alert.target_user, alert.system, alert.status, alert.created_at, alert.rule_id, alert.rule_weight, JSON.stringify(matchedEventsForDb)]);
      
      logger.info(`Alert created: ${alertId} for rule ${rule.id}, user ${user}`);
      
      if (this.io) {
        this.io.emit('new_alert', alert);
      }
      
      // Track in correlator-specific alerts
      this.correlatorAlerts.unshift(alert);
      if (this.correlatorAlerts.length > 1000) this.correlatorAlerts.pop();
      
      // Track for deduplication
      userAlerts.set(rule.id, { alertId, timestamp: nowMs });
      this.recentAlerts.set(user, userAlerts);
      
      // Clean up old deduplication entries periodically
      if (userAlerts.size > 100) {
        const cutoff = nowMs - this.ALERT_DEDUP_WINDOW_MS;
        for (const [key, value] of userAlerts.entries()) {
          if (value.timestamp < cutoff) userAlerts.delete(key);
        }
      }
      
      return alert;
    } catch (err) {
      _logDbError('_createAlert INSERT', err);
      // In-memory fallback
      memoryAlerts.unshift(alert);
      if (memoryAlerts.length > 1000) memoryAlerts.pop();
      // Also track in correlator-specific alerts
      this.correlatorAlerts.unshift(alert);
      if (this.correlatorAlerts.length > 1000) this.correlatorAlerts.pop();
      
      logger.info(`In-memory alert created: ${alertId} for rule ${rule.id}, user ${user}`);
      
      if (this.io) {
        this.io.emit('new_alert', alert);
      }
      
      // Track for deduplication
      userAlerts.set(rule.id, { alertId, timestamp: nowMs });
      this.recentAlerts.set(user, userAlerts);
      
      // Clean up old deduplication entries periodically
      if (userAlerts.size > 100) {
        const cutoff = nowMs - this.ALERT_DEDUP_WINDOW_MS;
        for (const [key, value] of userAlerts.entries()) {
          if (value.timestamp < cutoff) userAlerts.delete(key);
        }
      }
      
      return alert;
    }
  }

  async _generateIncident(user, score, triggers, recommended_actions, events, generatedAlerts) {
    let severity = 'LOW';
    if (score > 0.6) severity = 'MEDIUM';
    if (score >= 0.8) severity = 'HIGH';

    const alertIds = generatedAlerts.map(a => a.id);
    
    const incident = {
      id: `INC-${Date.now()}`,
      timestamp: Date.now(),
      status: 'OPEN',
      user,
      severity,
      score: Math.min(score, 1.0).toFixed(2),
      triggers: triggers,
      recommended_actions: recommended_actions,
      involved_events: events,
      alert_ids: alertIds, // Link to generated alerts
    };

    this.incidents.push(incident);
    metricsService.incrementIncident();
    logger.warn(`INCIDENT DETECTED [${severity}] - User: ${user} - Score: ${incident.score} - Alerts: ${alertIds.join(', ')}`);

    if (mongoose.connection.readyState === 1 && IncidentModel) {
       try {
         await IncidentModel.create(incident);
       } catch (e) {
         logger.error("MongoDB persistence error", e);
       }
    }

    // JSON Audit Tracing
    logAudit('INCIDENT_GENERATED', 'SUCCESS', 'system', { incidentId: incident.id, severity, score, user, alertIds });

    if (this.io) {
      this.io.emit('new_incident', incident);
    }
    
    // Safety Net Auto-Mitigation
    if (severity === 'HIGH') {
      responseService.autoMitigate(incident).catch(err => logger.error("Auto mitigate failed", err));
    }
  }

  // Cleanup old deduplication entries
  _cleanupDedupCache() {
    const now = Date.now();
    const cutoff = now - this.ALERT_DEDUP_WINDOW_MS;
    for (const [user, alerts] of this.recentAlerts.entries()) {
      for (const [ruleId, value] of alerts.entries()) {
        if (value.timestamp < cutoff) alerts.delete(ruleId);
      }
      if (alerts.size === 0) this.recentAlerts.delete(user);
    }
  }
}

module.exports = new CorrelatorEngine();