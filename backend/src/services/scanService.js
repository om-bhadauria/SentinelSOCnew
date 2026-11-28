const logger = require('../utils/logger');
const db = require('../db');
const crypto = require('crypto');
const threatIntelService = require('./threatIntelService');
const { logAudit } = require('../utils/auditLogger');
const deviceService = require('./deviceService');

let socketIo = null;
try { socketIo = require('../services/rulesEngine').io; } catch (err) { logger.debug('Socket.io not available:', err.message); }

const FINDING_STATUSES = ['new', 'open', 'under_review', 'resolved', 'accepted_risk', 'false_positive'];

// In-memory fallback
const memoryScanJobs = new Map();
const memoryScanExecutions = new Map();
const memoryFindings = new Map();
const memorySchedules = new Map();

class ScanService {
  constructor() {
    this.schedulerInterval = null;
    this.runningScans = new Map(); // scanJobId -> { abortController, startTime }
    this.maxConcurrentScans = 3;
  }

  startScheduler() {
    if (this.schedulerInterval) return;
    this.schedulerInterval = setInterval(async () => {
      await this.processScheduledScans();
    }, 30000); // Check every 30 seconds
    logger.info('Scan scheduler started');
  }

  stopScheduler() {
    if (this.schedulerInterval) {
      clearInterval(this.schedulerInterval);
      this.schedulerInterval = null;
    }
  }

  async processScheduledScans() {
    try {
      const now = new Date();
      let schedules = [];

      if (db && db.query) {
        const result = await db.query(`
          SELECT * FROM scan_schedules 
          WHERE enabled = true 
          AND (next_run IS NULL OR next_run <= $1)
        `, [now.toISOString()]);
        schedules = result.rows;
      } else {
        // In-memory fallback
        for (const [, schedule] of memorySchedules.entries()) {
          if (schedule.enabled && (!schedule.next_run || new Date(schedule.next_run) <= now)) {
            schedules.push(schedule);
          }
        }
      }

      for (const schedule of schedules) {
        if (this.runningScans.size >= this.maxConcurrentScans) {
          logger.warn('Max concurrent scans reached, skipping scheduled scan');
          break;
        }
        
        try {
          await this.executeScheduledScan(schedule);
        } catch (err) {
          logger.error(`Failed to execute scheduled scan ${schedule.id}`, err.message);
        }
      }
    } catch (err) {
      logger.error('Error processing scheduled scans', err.message);
    }
  }

  async executeScheduledScan(schedule) {
    const scanJobId = crypto.randomUUID();
    const executionId = crypto.randomUUID();
    const now = new Date();

    // Create scan job
    const scanJob = {
      id: scanJobId,
      scan_type: schedule.scan_type,
      target_config: schedule.target_config,
      status: 'queued',
      created_at: now.toISOString(),
      schedule_id: schedule.id
    };

    // Create execution record
    const execution = {
      id: executionId,
      scan_job_id: scanJobId,
      schedule_id: schedule.id,
      started_at: now.toISOString(),
      status: 'running',
      trigger_type: 'scheduled',
      triggered_by: 'scheduler'
    };

    // Persist scan job
    if (db && db.query) {
      try {
        await db.query(`
          INSERT INTO scan_jobs (id, url, status, details, created_at)
          VALUES ($1, $2, $3, $4, $5)
        `, [scanJobId, JSON.stringify(schedule.target_config), 'queued', JSON.stringify(scanJob), now.toISOString()]);

        await db.query(`
          INSERT INTO scan_executions (id, scan_job_id, schedule_id, started_at, status, trigger_type, triggered_by)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [executionId, scanJobId, schedule.id, execution.started_at, 'running', 'scheduled', 'scheduler']);
      } catch (err) {
        logger.warn('DB unavailable for scheduled scan persistence', err.message);
        memoryScanJobs.set(scanJobId, scanJob);
        memoryScanExecutions.set(executionId, execution);
      }
    } else {
      memoryScanJobs.set(scanJobId, scanJob);
      memoryScanExecutions.set(executionId, execution);
    }

    // Update schedule
    const nextRun = this.calculateNextRun(schedule.schedule_cron, schedule.timezone);
    if (db && db.query) {
      try {
        await db.query(`
          UPDATE scan_schedules 
          SET last_run = $2, next_run = $3, run_count = run_count + 1, updated_at = NOW()
          WHERE id = $1
        `, [schedule.id, now.toISOString(), nextRun?.toISOString() || null]);
      } catch (err) {
        logger.warn('DB unavailable for schedule update', err.message);
      }
    }

    // Emit Socket.IO event
    if (socketIo) {
      socketIo.emit('scan:created', { scanJobId, scanJob, scheduleId: schedule.id });
      socketIo.emit('scan:queued', { scanJobId, scanJob });
    }

    logAudit('SCAN_SCHEDULED_EXECUTED', 'SUCCESS', 'scheduler', { scanJobId, scheduleId: schedule.id });

    // Execute scan asynchronously
    this.runScan(scanJobId, executionId, scanJob, 'scheduled', 'scheduler').catch(err => {
      logger.error(`Scheduled scan ${scanJobId} failed`, err.message);
    });
  }

  calculateNextRun(cronExpression, _timezone) {
    // Simple cron parsing for common patterns
    // In production, use a proper cron library like croner
    if (!cronExpression) return null;
    
    try {
      const parts = cronExpression.split(' ');
      if (parts.length >= 5) {
        const minute = parts[0];
        const hour = parts[1];
        const _dayOfMonth = parts[2];
        const _month = parts[3];
        const _dayOfWeek = parts[4];
        
        // Very basic - just add interval based on cron pattern
        // This is a simplified implementation
        const now = new Date();
        if (minute !== '*' && hour !== '*') {
          // Specific time daily
          const next = new Date(now);
          next.setHours(parseInt(hour), parseInt(minute), 0, 0);
          if (next <= now) next.setDate(next.getDate() + 1);
          return next;
        } else if (minute !== '*') {
          // Every hour at specific minute
          const next = new Date(now);
          next.setMinutes(parseInt(minute), 0, 0);
          if (next <= now) next.setHours(next.getHours() + 1);
          return next;
        }
      }
    } catch (err) {
      logger.warn('Failed to parse cron expression', err.message);
    }
    return null;
  }

  async createScanJob(scanData, triggeredBy, triggerType = 'manual') {
    const scanJobId = crypto.randomUUID();
    const executionId = crypto.randomUUID();
    const now = new Date();

    const scanJob = {
      id: scanJobId,
      scan_type: scanData.scan_type,
      target_config: scanData.target_config,
      status: 'queued',
      created_at: now.toISOString()
    };

    const execution = {
      id: executionId,
      scan_job_id: scanJobId,
      started_at: now.toISOString(),
      status: 'running',
      trigger_type: triggerType,
      triggered_by: triggeredBy
    };

    // Persist
    if (db && db.query) {
      try {
        await db.query(`
          INSERT INTO scan_jobs (id, url, status, details, created_at)
          VALUES ($1, $2, $3, $4, $5)
        `, [scanJobId, JSON.stringify(scanData.target_config), 'queued', JSON.stringify(scanJob), now.toISOString()]);

        await db.query(`
          INSERT INTO scan_executions (id, scan_job_id, started_at, status, trigger_type, triggered_by)
          VALUES ($1, $2, $3, $4, $5, $6)
        `, [executionId, scanJobId, execution.started_at, 'running', triggerType, triggeredBy]);
      } catch (err) {
        logger.warn('DB unavailable for scan persistence', err.message);
        memoryScanJobs.set(scanJobId, scanJob);
        memoryScanExecutions.set(executionId, execution);
      }
    } else {
      memoryScanJobs.set(scanJobId, scanJob);
      memoryScanExecutions.set(executionId, execution);
    }

    // Emit Socket.IO events
    if (socketIo) {
      socketIo.emit('scan:created', { scanJobId, scanJob });
      socketIo.emit('scan:queued', { scanJobId, scanJob });
    }

    logAudit('SCAN_CREATED', 'SUCCESS', triggeredBy, { scanJobId, scanType: scanData.scan_type });

    // Execute scan asynchronously
    this.runScan(scanJobId, executionId, scanJob, triggerType, triggeredBy).catch(err => {
      logger.error(`Scan ${scanJobId} failed`, err.message);
    });

    return { scanJobId, executionId, scanJob };
  }

  async runScan(scanJobId, executionId, scanJob, triggerType, triggeredBy) {
    // Check concurrency limit
    if (this.runningScans.size >= this.maxConcurrentScans) {
      // Re-queue
      setTimeout(() => this.runScan(scanJobId, executionId, scanJob, triggerType, triggeredBy), 5000);
      return;
    }

    const abortController = new AbortController();
    const startTime = Date.now();
    
    this.runningScans.set(scanJobId, { abortController, startTime });

    try {
      // Update status to running
      await this.updateScanStatus(scanJobId, 'running');
      if (socketIo) {
        socketIo.emit('scan:started', { scanJobId });
      }
      logAudit('SCAN_STARTED', 'SUCCESS', triggeredBy, { scanJobId });

      // Execute based on scan type
      let result;
      switch (scanJob.scan_type) {
        case 'url':
          result = await this.executeUrlScan(scanJob, abortController.signal);
          break;
        case 'file_hash':
          result = await this.executeFileHashScan(scanJob, abortController.signal);
          break;
        case 'domain':
          result = await this.executeDomainScan(scanJob, abortController.signal);
          break;
        case 'ip':
          result = await this.executeIpScan(scanJob, abortController.signal);
          break;
        case 'endpoint':
          result = await this.executeEndpointScan(scanJob, abortController.signal);
          break;
        default:
          throw new Error(`Unsupported scan type: ${scanJob.scan_type}`);
      }

      // Process findings
      await this.processFindings(scanJobId, result.findings || []);

      // Update scan job with results
      const duration = Date.now() - startTime;
      await this.completeScan(scanJobId, executionId, result, duration, triggeredBy);

      if (socketIo) {
        socketIo.emit('scan:completed', { scanJobId, result });
      }
      logAudit('SCAN_COMPLETED', 'SUCCESS', triggeredBy, { scanJobId, verdict: result.verdict, findingsCount: result.findings?.length || 0 });

    } catch (err) {
      if (err.name === 'AbortError' || abortController.signal.aborted) {
        await this.cancelScan(scanJobId, executionId, triggeredBy);
        if (socketIo) {
          socketIo.emit('scan:cancelled', { scanJobId });
        }
        logAudit('SCAN_CANCELLED', 'SUCCESS', triggeredBy, { scanJobId });
      } else {
        const duration = Date.now() - startTime;
        await this.failScan(scanJobId, executionId, err.message, duration, triggeredBy);
        if (socketIo) {
          socketIo.emit('scan:failed', { scanJobId, error: err.message });
        }
        logAudit('SCAN_FAILED', 'FAILURE', triggeredBy, { scanJobId, error: err.message });
      }
    } finally {
      this.runningScans.delete(scanJobId);
    }
  }

  async executeUrlScan(scanJob, signal) {
    const targetConfig = scanJob.target_config;
    const url = targetConfig.url || targetConfig.target;
    
    if (!url) throw new Error('URL is required for URL scan');

    // Check for cancellation
    if (signal.aborted) throw new Error('Scan cancelled');

    // Emit progress
    if (socketIo) {
      socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 25, stage: 'fetching_url' });
    }

    // Use threat intelligence service to check URL
    const tiMatch = await threatIntelService.checkIndicator(url);
    
    if (signal.aborted) throw new Error('Scan cancelled');

    if (socketIo) {
      socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 50, stage: 'analyzing_content' });
    }

    // Local heuristic analysis (fallback when providers unavailable)
    const localVerdict = this.buildLocalVerdict(url);
    
    if (signal.aborted) throw new Error('Scan cancelled');

    if (socketIo) {
      socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 75, stage: 'enriching_intel' });
    }

    // Combine results
    const findings = [];
    
    if (tiMatch) {
      findings.push({
        finding_type: 'threat_intel_match',
        title: `Threat Intelligence Match: ${tiMatch.category}`,
        description: `URL matched threat intelligence: ${tiMatch.source} - ${tiMatch.category}`,
        severity: tiMatch.severity || 'medium',
        confidence: tiMatch.confidence || 70,
        target_value: url,
        target_type: 'url',
        detection_source: 'threat_intel',
        evidence: { source: tiMatch.source, raw_match: tiMatch },
        remediation: 'Block URL and investigate related traffic'
      });
    }

    if (localVerdict.verdict === 'malicious') {
      findings.push({
        finding_type: 'malware',
        title: 'Suspicious URL Pattern Detected',
        description: localVerdict.details.threat,
        severity: 'high',
        confidence: 80,
        target_value: url,
        target_type: 'url',
        detection_source: 'local_heuristic',
        evidence: { keywords: localVerdict.details.matched_keywords },
        remediation: 'Block URL and investigate user interaction'
      });
    }

    if (socketIo) {
      socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 100, stage: 'complete' });
    }

    return {
      verdict: localVerdict.verdict,
      details: localVerdict.details,
      findings,
      scan_metadata: {
        url,
        ti_match: !!tiMatch,
        scan_duration_ms: 0 // Will be set by caller
      }
    };
  }

  async executeFileHashScan(scanJob, signal) {
    const targetConfig = scanJob.target_config;
    const hash = targetConfig.hash || targetConfig.target;
    
    if (!hash) throw new Error('File hash is required for file hash scan');

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 25, stage: 'validating_hash' });

    // Check hash format
    const hashType = this.detectHashType(hash);
    if (!hashType) throw new Error('Invalid hash format');

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 50, stage: 'checking_threat_intel' });

    // Check threat intelligence
    const tiMatch = await threatIntelService.checkIndicator(hash);
    
    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 75, stage: 'analyzing_reputation' });

    const findings = [];
    
    if (tiMatch) {
      findings.push({
        finding_type: 'threat_intel_match',
        title: `Threat Intelligence Match: ${tiMatch.category}`,
        description: `File hash matched threat intelligence: ${tiMatch.source} - ${tiMatch.category}`,
        severity: tiMatch.severity || 'high',
        confidence: tiMatch.confidence || 80,
        target_value: hash,
        target_type: 'file',
        detection_source: 'threat_intel',
        evidence: { source: tiMatch.source, hash_type: hashType, raw_match: tiMatch },
        remediation: 'Quarantine file and investigate execution history'
      });
    }

    // Local reputation check (demo)
    if (Math.random() < 0.1) { // 10% chance of suspicious hash in demo
      findings.push({
        finding_type: 'malware',
        title: 'Suspicious File Hash',
        description: 'File hash matches known malicious patterns in local database',
        severity: 'high',
        confidence: 75,
        target_value: hash,
        target_type: 'file',
        detection_source: 'local_database',
        evidence: { hash_type: hashType },
        remediation: 'Quarantine file and run behavioral analysis'
      });
    }

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 100, stage: 'complete' });

    const verdict = findings.length > 0 ? 'malicious' : 'clean';
    return {
      verdict,
      details: { hash_type: hashType, threat_intel_match: !!tiMatch },
      findings,
      scan_metadata: { hash, hash_type: hashType }
    };
  }

  async executeDomainScan(scanJob, signal) {
    const targetConfig = scanJob.target_config;
    const domain = targetConfig.domain || targetConfig.target;
    
    if (!domain) throw new Error('Domain is required for domain scan');

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 25, stage: 'resolving_domain' });

    // Check threat intelligence
    const tiMatch = await threatIntelService.checkIndicator(domain);
    
    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 75, stage: 'checking_reputation' });

    const findings = [];
    
    if (tiMatch) {
      findings.push({
        finding_type: 'threat_intel_match',
        title: `Threat Intelligence Match: ${tiMatch.category}`,
        description: `Domain matched threat intelligence: ${tiMatch.source} - ${tiMatch.category}`,
        severity: tiMatch.severity || 'medium',
        confidence: tiMatch.confidence || 70,
        target_value: domain,
        target_type: 'domain',
        detection_source: 'threat_intel',
        evidence: { source: tiMatch.source, raw_match: tiMatch },
        remediation: 'Block domain at DNS/proxy level and investigate traffic'
      });
    }

    // Local checks (demo)
    const suspiciousTlds = ['.xyz', '.top', '.club', '.online', '.site'];
    const suspiciousKeywords = ['phish', 'login', 'secure', 'verify', 'account', 'bank', 'paypal', 'microsoft', 'amazon'];
    
    if (suspiciousTlds.some(tld => domain.endsWith(tld)) || 
        suspiciousKeywords.some(kw => domain.toLowerCase().includes(kw))) {
      findings.push({
        finding_type: 'suspicious_file',
        title: 'Suspicious Domain Characteristics',
        description: 'Domain exhibits characteristics commonly associated with phishing or malicious activity',
        severity: 'medium',
        confidence: 65,
        target_value: domain,
        target_type: 'domain',
        detection_source: 'heuristic',
        evidence: { tld: domain.split('.').pop(), keywords_matched: suspiciousKeywords.filter(kw => domain.toLowerCase().includes(kw)) },
        remediation: 'Monitor traffic to this domain and consider blocking'
      });
    }

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 100, stage: 'complete' });

    const verdict = findings.length > 0 ? 'malicious' : 'clean';
    return {
      verdict,
      details: { domain, threat_intel_match: !!tiMatch },
      findings,
      scan_metadata: { domain }
    };
  }

  async executeIpScan(scanJob, signal) {
    const targetConfig = scanJob.target_config;
    const ip = targetConfig.ip || targetConfig.target;
    
    if (!ip) throw new Error('IP address is required for IP scan');

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 25, stage: 'validating_ip' });

    // Check threat intelligence
    const tiMatch = await threatIntelService.checkIndicator(ip);
    
    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 75, stage: 'checking_reputation' });

    const findings = [];
    
    if (tiMatch) {
      findings.push({
        finding_type: 'threat_intel_match',
        title: `Threat Intelligence Match: ${tiMatch.category}`,
        description: `IP address matched threat intelligence: ${tiMatch.source} - ${tiMatch.category}`,
        severity: tiMatch.severity || 'high',
        confidence: tiMatch.confidence || 80,
        target_value: ip,
        target_type: 'ip',
        detection_source: 'threat_intel',
        evidence: { source: tiMatch.source, raw_match: tiMatch },
        remediation: 'Block IP at firewall and investigate connections'
      });
    }

    // Local checks (demo - check for private ranges, known bad ASNs, etc.)
    const isPrivate = this.isPrivateIp(ip);
    if (isPrivate) {
      findings.push({
        finding_type: 'configuration_issue',
        title: 'Private IP Address Scanned',
        description: 'Scanned IP address is in private address space (RFC 1918)',
        severity: 'info',
        confidence: 100,
        target_value: ip,
        target_type: 'ip',
        detection_source: 'local_validation',
        evidence: { ip_type: 'private' },
        remediation: 'Ensure scanning targets are external IP addresses'
      });
    }

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 100, stage: 'complete' });

    const verdict = findings.some(f => f.severity !== 'info') ? 'malicious' : 'clean';
    return {
      verdict,
      details: { ip, threat_intel_match: !!tiMatch, is_private: isPrivate },
      findings,
      scan_metadata: { ip }
    };
  }

  async executeEndpointScan(scanJob, signal) {
    const targetConfig = scanJob.target_config;
    const deviceId = targetConfig.device_id;
    
    if (!deviceId) throw new Error('Device ID is required for endpoint scan');

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 25, stage: 'validating_device' });

    // Get device info
    const device = await deviceService.getDevice(deviceId);
    if (!device) throw new Error('Device not found');

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 50, stage: 'scanning_endpoint' });

    // Simulate endpoint scan (in real implementation, this would call an agent)
    const findings = [];
    
    // Check device risk
    if (device.risk_score >= 0.7) {
      findings.push({
        finding_type: 'vulnerability',
        title: 'High Risk Device',
        description: `Device has elevated risk score (${Math.round(device.risk_score * 100)}/100)`,
        severity: 'high',
        confidence: 85,
        target_value: deviceId,
        target_type: 'device',
        detection_source: 'device_risk_assessment',
        evidence: { risk_score: device.risk_score, risk_factors: device.risk_factors },
        remediation: 'Investigate device activity and consider isolation'
      });
    }

    // Simulate vulnerability findings
    if (Math.random() < 0.3) {
      findings.push({
        finding_type: 'vulnerability',
        title: 'Outdated Software Detected',
        description: 'Endpoint has software with known vulnerabilities',
        severity: 'medium',
        confidence: 70,
        target_value: deviceId,
        target_type: 'device',
        detection_source: 'endpoint_scanner',
        evidence: { cve: 'CVE-2024-XXXX', software: 'Example Software 1.0' },
        remediation: 'Update software to latest version'
      });
    }

    if (signal.aborted) throw new Error('Scan cancelled');
    if (socketIo) socketIo.emit('scan:progress', { scanJobId: scanJob.id, progress: 100, stage: 'complete' });

    const verdict = findings.length > 0 ? 'malicious' : 'clean';
    return {
      verdict,
      details: { device_id: deviceId, device_name: device.device_name },
      findings,
      scan_metadata: { device_id: deviceId }
    };
  }

  detectHashType(hash) {
    const len = hash.length;
    if (len === 32) return 'md5';
    if (len === 40) return 'sha1';
    if (len === 64) return 'sha256';
    return null;
  }

  isPrivateIp(ip) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4) return false;
    // 10.0.0.0/8
    if (parts[0] === 10) return true;
    // 172.16.0.0/12
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    // 192.168.0.0/16
    if (parts[0] === 192 && parts[1] === 168) return true;
    // 127.0.0.0/8
    if (parts[0] === 127) return true;
    // 169.254.0.0/16 (link-local)
    if (parts[0] === 169 && parts[1] === 254) return true;
    return false;
  }

  buildLocalVerdict(url) {
    const suspiciousKeywords = ['login', 'free', '.xyz', 'secure-', 'banking', 'credential', 'phishing', 'verify', 'account', 'verify', 'signin', 'password', 'credential'];
    const urlLower = url.toLowerCase();
    const matchedKeywords = suspiciousKeywords.filter(kw => urlLower.includes(kw));
    const malicious = matchedKeywords.length > 0;

    return {
      verdict: malicious ? 'malicious' : 'clean',
      details: {
        score: malicious ? 88 : 10,
        threat: malicious
            ? 'Suspicious URL tokens detected by local fallback scanner.'
            : 'Domain appears benign based on local fallback checks.',
        matched_keywords: matchedKeywords
      }
    };
  }

  async processFindings(scanJobId, findings) {
    const now = new Date().toISOString();
    
    for (const finding of findings) {
      const findingId = crypto.randomUUID();
      const findingRecord = {
        id: findingId,
        scan_job_id: scanJobId,
        finding_type: finding.finding_type,
        title: finding.title,
        description: finding.description,
        severity: finding.severity,
        confidence: finding.confidence,
        target_value: finding.target_value,
        target_type: finding.target_type,
        detection_source: finding.detection_source,
        evidence: finding.evidence ? JSON.stringify(finding.evidence) : null,
        remediation: finding.remediation,
        status: 'new',
        first_seen: now,
        last_seen: now
      };

      // Persist finding
      if (db && db.query) {
        try {
          await db.query(`
            INSERT INTO scan_findings (id, scan_job_id, finding_type, title, description, severity, confidence, 
              target_value, target_type, detection_source, evidence, remediation, status, first_seen, last_seen)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14)
          `, [
            findingId, scanJobId, findingRecord.finding_type, findingRecord.title,
            findingRecord.description, findingRecord.severity, findingRecord.confidence,
            findingRecord.target_value, findingRecord.target_type, findingRecord.detection_source,
            findingRecord.evidence, findingRecord.remediation, findingRecord.status
          ]);
        } catch (err) {
          logger.warn('DB unavailable for finding persistence', err.message);
          memoryFindings.set(findingId, findingRecord);
        }
      } else {
        memoryFindings.set(findingId, findingRecord);
      }

      // Emit Socket.IO event
      if (socketIo) {
        socketIo.emit('scan:finding_created', { scanJobId, finding: findingRecord });
      }

      logAudit('SCAN_FINDING_CREATED', 'SUCCESS', 'system', { scanJobId, findingId, severity: finding.severity });
    }
  }

  async completeScan(scanJobId, executionId, result, duration, _triggeredBy) {
    const now = new Date().toISOString();
    
    // Update scan job
    if (db && db.query) {
      try {
        await db.query(`
          UPDATE scan_jobs 
          SET status = 'completed', verdict = $2, details = $3, updated_at = NOW()
          WHERE id = $1
        `, [scanJobId, result.verdict, JSON.stringify(result.details)]);

        await db.query(`
          UPDATE scan_executions 
          SET status = 'completed', completed_at = $2, duration_ms = $3, findings_count = $4
          WHERE id = $1
        `, [executionId, now, duration, result.findings?.length || 0]);
      } catch (err) {
        logger.warn('DB unavailable for scan completion', err.message);
        if (memoryScanJobs.has(scanJobId)) {
          const job = memoryScanJobs.get(scanJobId);
          job.status = 'completed';
          job.verdict = result.verdict;
          job.details = result.details;
        }
        if (memoryScanExecutions.has(executionId)) {
          const exec = memoryScanExecutions.get(executionId);
          exec.status = 'completed';
          exec.completed_at = now;
          exec.duration_ms = duration;
          exec.findings_count = result.findings?.length || 0;
        }
      }
    } else {
      if (memoryScanJobs.has(scanJobId)) {
        const job = memoryScanJobs.get(scanJobId);
        job.status = 'completed';
        job.verdict = result.verdict;
        job.details = result.details;
      }
      if (memoryScanExecutions.has(executionId)) {
        const exec = memoryScanExecutions.get(executionId);
        exec.status = 'completed';
        exec.completed_at = now;
        exec.duration_ms = duration;
        exec.findings_count = result.findings?.length || 0;
      }
    }
  }

  async failScan(scanJobId, executionId, errorMessage, duration, _triggeredBy) {
    const now = new Date().toISOString();
    
    if (db && db.query) {
      try {
        await db.query(`
          UPDATE scan_jobs 
          SET status = 'failed', details = $2, updated_at = NOW()
          WHERE id = $1
        `, [scanJobId, JSON.stringify({ error: errorMessage })]);

        await db.query(`
          UPDATE scan_executions 
          SET status = 'failed', completed_at = $2, duration_ms = $3, error_message = $4
          WHERE id = $1
        `, [executionId, now, duration, errorMessage]);
      } catch (err) {
        logger.warn('DB unavailable for scan failure', err.message);
        if (memoryScanJobs.has(scanJobId)) {
          memoryScanJobs.get(scanJobId).status = 'failed';
        }
        if (memoryScanExecutions.has(executionId)) {
          memoryScanExecutions.get(executionId).status = 'failed';
        }
      }
    } else {
      if (memoryScanJobs.has(scanJobId)) {
        memoryScanJobs.get(scanJobId).status = 'failed';
      }
      if (memoryScanExecutions.has(executionId)) {
        memoryScanExecutions.get(executionId).status = 'failed';
      }
    }
  }

  async cancelScan(scanJobId, executionId, _triggeredBy) {
    const now = new Date().toISOString();
    
    if (db && db.query) {
      try {
        await db.query(`
          UPDATE scan_jobs 
          SET status = 'cancelled', updated_at = NOW()
          WHERE id = $1
        `, [scanJobId]);

        await db.query(`
          UPDATE scan_executions 
          SET status = 'cancelled', completed_at = $2
          WHERE id = $1
        `, [executionId, now]);
      } catch (err) {
        logger.warn('DB unavailable for scan cancellation', err.message);
        if (memoryScanJobs.has(scanJobId)) memoryScanJobs.get(scanJobId).status = 'cancelled';
        if (memoryScanExecutions.has(executionId)) memoryScanExecutions.get(executionId).status = 'cancelled';
      }
    } else {
      if (memoryScanJobs.has(scanJobId)) memoryScanJobs.get(scanJobId).status = 'cancelled';
      if (memoryScanExecutions.has(executionId)) memoryScanExecutions.get(executionId).status = 'cancelled';
    }
  }

  async updateScanStatus(scanJobId, status) {
    if (db && db.query) {
      try {
        await db.query('UPDATE scan_jobs SET status = $2, updated_at = NOW() WHERE id = $1', [scanJobId, status]);
      } catch (err) {
        if (memoryScanJobs.has(scanJobId)) memoryScanJobs.get(scanJobId).status = status;
      }
    } else {
      if (memoryScanJobs.has(scanJobId)) memoryScanJobs.get(scanJobId).status = status;
    }
  }

  // Scan Job Management
  async listScanJobs(filters = {}, pagination = {}) {
    const { page = 1, limit = 20 } = pagination;
    const offset = (page - 1) * limit;
    const whereClauses = [];
    const params = [];
    let paramIndex = 1;

    if (filters.status) {
      whereClauses.push(`status = $${paramIndex++}`);
      params.push(filters.status);
    }
    if (filters.scan_type) {
      whereClauses.push(`(details->>'scan_type') = $${paramIndex++}`);
      params.push(filters.scan_type);
    }
    if (filters.search) {
      whereClauses.push(`(url ILIKE $${paramIndex} OR (details->>'target') ILIKE $${paramIndex})`);
      params.push(`%${filters.search}%`);
      paramIndex++;
    }
    if (filters.from) {
      whereClauses.push(`created_at >= $${paramIndex++}`);
      params.push(filters.from);
    }
    if (filters.to) {
      whereClauses.push(`created_at <= $${paramIndex++}`);
      params.push(filters.to);
    }

    const whereClause = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const sortField = filters.sort || 'created_at';
    const sortOrder = filters.order === 'asc' ? 'ASC' : 'DESC';

    let jobs = [];
    let total = 0;

    if (db && db.query) {
      try {
        const countResult = await db.query(`SELECT COUNT(*) FROM scan_jobs ${whereClause}`, params);
        total = parseInt(countResult.rows[0].count, 10);

        params.push(limit, offset);
        const result = await db.query(
          `SELECT * FROM scan_jobs ${whereClause} ORDER BY ${sortField} ${sortOrder} LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
          params
        );
        jobs = result.rows.map(j => ({
          ...j,
          details: typeof j.details === 'string' ? JSON.parse(j.details) : j.details
        }));
      } catch (err) {
        logger.warn('DB unavailable for scan job listing', err.message);
        let filtered = Array.from(memoryScanJobs.values());
        if (filters.status) filtered = filtered.filter(j => j.status === filters.status);
        if (filters.scan_type) filtered = filtered.filter(j => j.details?.scan_type === filters.scan_type);
        total = filtered.length;
        jobs = filtered.slice(offset, offset + limit);
      }
    } else {
      let filtered = Array.from(memoryScanJobs.values());
      if (filters.status) filtered = filtered.filter(j => j.status === filters.status);
      if (filters.scan_type) filtered = filtered.filter(j => j.details?.scan_type === filters.scan_type);
      total = filtered.length;
      jobs = filtered.slice(offset, offset + limit);
    }

    return {
      jobs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  }

  async getScanJob(id) {
    if (db && db.query) {
      try {
        const result = await db.query('SELECT * FROM scan_jobs WHERE id = $1', [id]);
        if (result.rows.length > 0) {
          const job = result.rows[0];
          return { ...job, details: typeof job.details === 'string' ? JSON.parse(job.details) : job.details };
        }
      } catch (err) {
        logger.warn('DB unavailable for scan job get', err.message);
      }
    }
    return memoryScanJobs.get(id) || null;
  }

  async getScanResults(id) {
    const job = await this.getScanJob(id);
    if (!job) return null;

    let findings = [];
    let execution = null;

    if (db && db.query) {
      try {
        const findingsResult = await db.query('SELECT * FROM scan_findings WHERE scan_job_id = $1 ORDER BY severity DESC, first_seen DESC', [id]);
        findings = findingsResult.rows.map(f => ({
          ...f,
          evidence: typeof f.evidence === 'string' ? JSON.parse(f.evidence) : f.evidence
        }));

        const execResult = await db.query('SELECT * FROM scan_executions WHERE scan_job_id = $1 ORDER BY started_at DESC LIMIT 1', [id]);
        if (execResult.rows.length > 0) {
          execution = execResult.rows[0];
        }
      } catch (err) {
        logger.warn('DB unavailable for scan results', err.message);
        findings = Array.from(memoryFindings.values()).filter(f => f.scan_job_id === id);
        execution = Array.from(memoryScanExecutions.values()).find(e => e.scan_job_id === id);
      }
    } else {
      findings = Array.from(memoryFindings.values()).filter(f => f.scan_job_id === id);
      execution = Array.from(memoryScanExecutions.values()).find(e => e.scan_job_id === id);
    }

    return {
      job,
      findings,
      execution
    };
  }

  async cancelScanJob(id, cancelledBy) {
    const job = await this.getScanJob(id);
    if (!job) return null;
    if (['completed', 'failed', 'cancelled'].includes(job.status)) {
      throw new Error(`Cannot cancel scan with status: ${job.status}`);
    }

    // Find running execution
    let executionId = null;
    if (db && db.query) {
      try {
        const execResult = await db.query('SELECT id FROM scan_executions WHERE scan_job_id = $1 AND status = \'running\'', [id]);
        if (execResult.rows.length > 0) {
          executionId = execResult.rows[0].id;
        }
      } catch (err) {
        // fallback
      }
    }
    if (!executionId) {
      for (const [eid, exec] of memoryScanExecutions.entries()) {
        if (exec.scan_job_id === id && exec.status === 'running') {
          executionId = eid;
          break;
        }
      }
    }

    if (executionId) {
      await this.cancelScan(id, executionId, cancelledBy);
    } else {
      await this.cancelScan(id, crypto.randomUUID(), cancelledBy);
    }

    logAudit('SCAN_CANCELLED_BY_USER', 'SUCCESS', cancelledBy, { scanJobId: id });
    return { success: true };
  }

  // Scan Findings
  async listFindings(filters = {}, pagination = {}) {
    const { page = 1, limit = 50 } = pagination;
    const offset = (page - 1) * limit;
    const whereClauses = [];
    const params = [];
    let paramIndex = 1;

    if (filters.severity) {
      whereClauses.push(`severity = $${paramIndex++}`);
      params.push(filters.severity);
    }
    if (filters.status) {
      whereClauses.push(`status = $${paramIndex++}`);
      params.push(filters.status);
    }
    if (filters.finding_type) {
      whereClauses.push(`finding_type = $${paramIndex++}`);
      params.push(filters.finding_type);
    }
    if (filters.scan_job_id) {
      whereClauses.push(`scan_job_id = $${paramIndex++}`);
      params.push(filters.scan_job_id);
    }
    if (filters.target_type) {
      whereClauses.push(`target_type = $${paramIndex++}`);
      params.push(filters.target_type);
    }
    if (filters.search) {
      whereClauses.push(`(title ILIKE $${paramIndex} OR target_value ILIKE $${paramIndex})`);
      params.push(`%${filters.search}%`);
      paramIndex++;
    }

    const whereClause = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const sortField = filters.sort || 'first_seen';
    const sortOrder = filters.order === 'asc' ? 'ASC' : 'DESC';

    let findings = [];
    let total = 0;

    if (db && db.query) {
      try {
        const countResult = await db.query(`SELECT COUNT(*) FROM scan_findings ${whereClause}`, params);
        total = parseInt(countResult.rows[0].count, 10);

        params.push(limit, offset);
        const result = await db.query(
          `SELECT * FROM scan_findings ${whereClause} ORDER BY ${sortField} ${sortOrder} LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
          params
        );
        findings = result.rows.map(f => ({
          ...f,
          evidence: typeof f.evidence === 'string' ? JSON.parse(f.evidence) : f.evidence
        }));
      } catch (err) {
        logger.warn('DB unavailable for findings listing', err.message);
        let filtered = Array.from(memoryFindings.values());
        if (filters.severity) filtered = filtered.filter(f => f.severity === filters.severity);
        if (filters.status) filtered = filtered.filter(f => f.status === filters.status);
        if (filters.finding_type) filtered = filtered.filter(f => f.finding_type === filters.finding_type);
        if (filters.scan_job_id) filtered = filtered.filter(f => f.scan_job_id === filters.scan_job_id);
        total = filtered.length;
        findings = filtered.slice(offset, offset + limit);
      }
    } else {
      let filtered = Array.from(memoryFindings.values());
      if (filters.severity) filtered = filtered.filter(f => f.severity === filters.severity);
      if (filters.status) filtered = filtered.filter(f => f.status === filters.status);
      if (filters.finding_type) filtered = filtered.filter(f => f.finding_type === filters.finding_type);
      if (filters.scan_job_id) filtered = filtered.filter(f => f.scan_job_id === filters.scan_job_id);
      total = filtered.length;
      findings = filtered.slice(offset, offset + limit);
    }

    return {
      findings,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  }

  async updateFindingStatus(id, status, updatedBy) {
    if (!FINDING_STATUSES.includes(status)) {
      throw new Error(`Invalid status: ${status}`);
    }

    const now = new Date().toISOString();
    let finding = null;

    if (db && db.query) {
      try {
        const resolvedAt = ['resolved', 'accepted_risk', 'false_positive'].includes(status) ? now : null;
        const result = await db.query(`
          UPDATE scan_findings 
          SET status = $2, last_seen = $3, resolved_at = $4, resolved_by = $5, updated_at = $3
          WHERE id = $1
          RETURNING *
        `, [id, status, now, resolvedAt, updatedBy]);
        if (result.rows.length > 0) finding = result.rows[0];
      } catch (err) {
        logger.warn('DB unavailable for finding update', err.message);
        if (memoryFindings.has(id)) {
          memoryFindings.get(id).status = status;
          memoryFindings.get(id).last_seen = now;
          memoryFindings.get(id).resolved_at = ['resolved', 'accepted_risk', 'false_positive'].includes(status) ? now : null;
          memoryFindings.get(id).resolved_by = updatedBy;
          finding = memoryFindings.get(id);
        }
      }
    } else {
      if (memoryFindings.has(id)) {
        memoryFindings.get(id).status = status;
        memoryFindings.get(id).last_seen = now;
        memoryFindings.get(id).resolved_at = ['resolved', 'accepted_risk', 'false_positive'].includes(status) ? now : null;
        memoryFindings.get(id).resolved_by = updatedBy;
        finding = memoryFindings.get(id);
      }
    }

    if (!finding) return null;

    if (socketIo) {
      socketIo.emit('finding:updated', { findingId: id, status, updatedBy });
    }

    logAudit('FINDING_STATUS_UPDATED', 'SUCCESS', updatedBy, { findingId: id, status });
    return finding;
  }

  // Scan Schedules
  async createSchedule(scheduleData, createdBy) {
    const scheduleId = crypto.randomUUID();
    const now = new Date().toISOString();
    const nextRun = this.calculateNextRun(scheduleData.schedule_cron, scheduleData.timezone);

    const schedule = {
      id: scheduleId,
      name: scheduleData.name,
      description: scheduleData.description,
      scan_type: scheduleData.scan_type,
      target_config: scheduleData.target_config,
      schedule_cron: scheduleData.schedule_cron,
      timezone: scheduleData.timezone || 'UTC',
      enabled: scheduleData.enabled !== false,
      priority: scheduleData.priority || 'normal',
      created_by: createdBy,
      organization_id: scheduleData.organization_id,
      next_run: nextRun?.toISOString(),
      run_count: 0,
      failure_count: 0,
      created_at: now,
      updated_at: now
    };

    if (db && db.query) {
      try {
        await db.query(`
          INSERT INTO scan_schedules (id, name, description, scan_type, target_config, schedule_cron, timezone, enabled, priority, created_by, organization_id, next_run)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        `, [
          scheduleId, schedule.name, schedule.description, schedule.scan_type,
          JSON.stringify(schedule.target_config), schedule.schedule_cron, schedule.timezone,
          schedule.enabled, schedule.priority, schedule.created_by, schedule.organization_id,
          schedule.next_run
        ]);
      } catch (err) {
        logger.warn('DB unavailable for schedule creation', err.message);
        memorySchedules.set(scheduleId, schedule);
      }
    } else {
      memorySchedules.set(scheduleId, schedule);
    }

    logAudit('SCAN_SCHEDULE_CREATED', 'SUCCESS', createdBy, { scheduleId, scanType: schedule.scan_type });
    return schedule;
  }

  async listSchedules(filters = {}, pagination = {}) {
    const { page = 1, limit = 20 } = pagination;
    const offset = (page - 1) * limit;
    const whereClauses = [];
    const params = [];
    let paramIndex = 1;

    if (filters.enabled !== undefined) {
      whereClauses.push(`enabled = $${paramIndex++}`);
      params.push(filters.enabled);
    }
    if (filters.scan_type) {
      whereClauses.push(`scan_type = $${paramIndex++}`);
      params.push(filters.scan_type);
    }
    if (filters.created_by) {
      whereClauses.push(`created_by = $${paramIndex++}`);
      params.push(filters.created_by);
    }
    if (filters.search) {
      whereClauses.push(`(name ILIKE $${paramIndex} OR description ILIKE $${paramIndex})`);
      params.push(`%${filters.search}%`);
      paramIndex++;
    }

    const whereClause = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    let schedules = [];
    let total = 0;

    if (db && db.query) {
      try {
        const countResult = await db.query(`SELECT COUNT(*) FROM scan_schedules ${whereClause}`, params);
        total = parseInt(countResult.rows[0].count, 10);

        params.push(limit, offset);
        const result = await db.query(
          `SELECT * FROM scan_schedules ${whereClause} ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
          params
        );
        schedules = result.rows.map(s => ({
          ...s,
          target_config: typeof s.target_config === 'string' ? JSON.parse(s.target_config) : s.target_config
        }));
      } catch (err) {
        logger.warn('DB unavailable for schedule listing', err.message);
        let filtered = Array.from(memorySchedules.values());
        if (filters.enabled !== undefined) filtered = filtered.filter(s => s.enabled === filters.enabled);
        if (filters.scan_type) filtered = filtered.filter(s => s.scan_type === filters.scan_type);
        total = filtered.length;
        schedules = filtered.slice(offset, offset + limit);
      }
    } else {
      let filtered = Array.from(memorySchedules.values());
      if (filters.enabled !== undefined) filtered = filtered.filter(s => s.enabled === filters.enabled);
      if (filters.scan_type) filtered = filtered.filter(s => s.scan_type === filters.scan_type);
      total = filtered.length;
      schedules = filtered.slice(offset, offset + limit);
    }

    return { schedules, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async getSchedule(id) {
    if (db && db.query) {
      try {
        const result = await db.query('SELECT * FROM scan_schedules WHERE id = $1', [id]);
        if (result.rows.length > 0) {
          const s = result.rows[0];
          return { ...s, target_config: typeof s.target_config === 'string' ? JSON.parse(s.target_config) : s.target_config };
        }
      } catch (err) {
        logger.warn('DB unavailable for schedule get', err.message);
      }
    }
    return memorySchedules.get(id) || null;
  }

  async updateSchedule(id, updates, updatedBy) {
    const schedule = await this.getSchedule(id);
    if (!schedule) return null;

    const allowedFields = ['name', 'description', 'schedule_cron', 'timezone', 'enabled', 'priority', 'target_config'];
    for (const key of allowedFields) {
      if (updates[key] !== undefined) {
        schedule[key] = updates[key];
      }
    }

    // Recalculate next run if cron changed
    if (updates.schedule_cron || updates.timezone) {
      schedule.next_run = this.calculateNextRun(schedule.schedule_cron, schedule.timezone)?.toISOString();
    }

    schedule.updated_at = new Date().toISOString();

    if (db && db.query) {
      try {
        const setClause = [];
        const values = [id];
        let paramIndex = 2;
        for (const key of allowedFields) {
          if (updates[key] !== undefined) {
            setClause.push(`${key} = $${paramIndex++}`);
            values.push(key === 'target_config' ? JSON.stringify(updates[key]) : updates[key]);
          }
        }
        if (updates.schedule_cron || updates.timezone) {
          setClause.push(`next_run = $${paramIndex++}`);
          values.push(schedule.next_run);
        }
        setClause.push('updated_at = NOW()');
        await db.query(`UPDATE scan_schedules SET ${setClause.join(', ')} WHERE id = $1`, values);
      } catch (err) {
        logger.warn('DB unavailable for schedule update', err.message);
        memorySchedules.set(id, schedule);
      }
    } else {
      memorySchedules.set(id, schedule);
    }

    logAudit('SCAN_SCHEDULE_UPDATED', 'SUCCESS', updatedBy, { scheduleId: id });
    return schedule;
  }

  async deleteSchedule(id, deletedBy) {
    const schedule = await this.getSchedule(id);
    if (!schedule) return null;

    if (db && db.query) {
      try {
        await db.query('DELETE FROM scan_schedules WHERE id = $1', [id]);
      } catch (err) {
        logger.warn('DB unavailable for schedule deletion', err.message);
      }
    } else {
      memorySchedules.delete(id);
    }

    logAudit('SCAN_SCHEDULE_DELETED', 'SUCCESS', deletedBy, { scheduleId: id });
    return { success: true };
  }

  // Scan Statistics
  async getScanStats() {
    let stats = {
      total: 0,
      byStatus: {},
      byType: {},
      totalFindings: 0,
      findingsBySeverity: {},
      avgDuration: 0,
      successRate: 0
    };

    if (db && db.query) {
      try {
        const jobsResult = await db.query('SELECT status, (details->>\'scan_type\') as scan_type FROM scan_jobs');
        const findingsResult = await db.query('SELECT severity FROM scan_findings');
        const execResult = await db.query('SELECT status, duration_ms FROM scan_executions WHERE status IN (\'completed\', \'failed\')');

        stats.total = jobsResult.rows.length;
        for (const row of jobsResult.rows) {
          stats.byStatus[row.status] = (stats.byStatus[row.status] || 0) + 1;
          if (row.scan_type) stats.byType[row.scan_type] = (stats.byType[row.scan_type] || 0) + 1;
        }
        stats.totalFindings = findingsResult.rows.length;
        for (const row of findingsResult.rows) {
          stats.findingsBySeverity[row.severity] = (stats.findingsBySeverity[row.severity] || 0) + 1;
        }
        let completedCount = 0;
        let durationSum = 0;
        for (const row of execResult.rows) {
          if (row.status === 'completed') {
            completedCount++;
            durationSum += parseInt(row.duration_ms || 0);
          }
        }
        stats.avgDuration = completedCount > 0 ? durationSum / completedCount : 0;
        stats.successRate = execResult.rows.length > 0 ? (completedCount / execResult.rows.length) * 100 : 0;
      } catch (err) {
        logger.warn('DB unavailable for scan stats', err.message);
      }
    } else {
      // In-memory fallback
      const jobs = Array.from(memoryScanJobs.values());
      const findings = Array.from(memoryFindings.values());
      const executions = Array.from(memoryScanExecutions.values()).filter(e => ['completed', 'failed'].includes(e.status));

      stats.total = jobs.length;
      for (const job of jobs) {
        stats.byStatus[job.status] = (stats.byStatus[job.status] || 0) + 1;
        if (job.details?.scan_type) stats.byType[job.details.scan_type] = (stats.byType[job.details.scan_type] || 0) + 1;
      }
      stats.totalFindings = findings.length;
      for (const f of findings) {
        stats.findingsBySeverity[f.severity] = (stats.findingsBySeverity[f.severity] || 0) + 1;
      }
      stats.avgDuration = executions.length > 0 ? executions.reduce((sum, e) => sum + (e.duration_ms || 0), 0) / executions.length : 0;
      stats.successRate = executions.length > 0 ? (executions.filter(e => e.status === 'completed').length / executions.length) * 100 : 0;
    }

    return stats;
  }
}

module.exports = new ScanService();