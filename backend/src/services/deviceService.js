const logger = require('../utils/logger');
const queueService = require('./queueService');
const db = require('../db');
const crypto = require('crypto');
const threatIntelService = require('./threatIntelService');
const { logAudit } = require('../utils/auditLogger');

let socketIo = null;
try { socketIo = require('../services/rulesEngine').io; } catch (err) { logger.debug('Socket.io not available:', err.message); }

// In-Memory Device Store for Demo (fallback when DB unavailable)
// Maps deviceId -> { firstSeen, lastSeen, ipHistory, users, expectedTimezone, agentHistory, metadata }
const deviceRegistry = new Map();

const HEARTBEAT_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

class DeviceService {
  constructor() {
    this.heartbeatInterval = null;
  }

  // Initialize heartbeat checker
  startHeartbeatChecker() {
    if (this.heartbeatInterval) return;
    this.heartbeatInterval = setInterval(async () => {
      await this.checkStaleDevices();
    }, 60000); // Check every minute
    logger.info('Device heartbeat checker started');
  }

  stopHeartbeatChecker() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  async checkStaleDevices() {
    try {
      if (db && db.query) {
        const result = await db.query(`
          UPDATE devices 
          SET status = 'offline', health_status = 'critical', updated_at = NOW()
          WHERE status != 'offline' 
          AND last_heartbeat IS NOT NULL 
          AND last_heartbeat < NOW() - INTERVAL '5 minutes'
        `);
        if (result.rowCount > 0) {
          logger.info(`Marked ${result.rowCount} devices as offline due to missed heartbeats`);
        }
      } else {
        // In-memory fallback
        const now = Date.now();
        for (const [_deviceId, device] of deviceRegistry.entries()) {
          if (device.lastHeartbeat && (now - device.lastHeartbeat) > HEARTBEAT_TIMEOUT_MS) {
            device.status = 'offline';
            device.healthStatus = 'critical';
          }
        }
      }
    } catch (err) {
      logger.warn('Failed to check stale devices', err.message);
    }
  }

  // Calculate device risk score based on multiple factors
  async calculateRiskScore(device) {
    let riskScore = 0;
    const factors = [];

    // Factor 1: Alert history
    try {
      const alertsResult = await db.query(`
        SELECT severity, COUNT(*) as count 
        FROM alerts 
        WHERE target_user = $1 OR source_ip = $2
        GROUP BY severity
      `, [device.user_id, device.last_ip]);
      
      for (const row of alertsResult.rows) {
        const weight = row.severity === 'critical' ? 0.3 : row.severity === 'high' ? 0.2 : row.severity === 'medium' ? 0.1 : 0.05;
        riskScore += weight * Math.min(row.count, 5);
        if (row.count > 0) {
          factors.push(`${row.count} ${row.severity} alert(s)`);
        }
      }
    } catch (err) {
      logger.debug('Could not fetch alerts for risk calculation', err.message);
    }

    // Factor 2: Open incidents
    try {
      const incidentsResult = await db.query(`
        SELECT COUNT(*) as count FROM incidents 
        WHERE user = $1 AND status IN ('OPEN', 'IN_PROGRESS', 'INVESTIGATING')
      `, [device.user_id]);
      const openIncidents = parseInt(incidentsResult.rows[0]?.count || 0);
      if (openIncidents > 0) {
        riskScore += 0.2 * Math.min(openIncidents, 3);
        factors.push(`${openIncidents} open incident(s)`);
      }
    } catch (err) {
      logger.debug('Could not fetch incidents for risk calculation', err.message);
    }

    // Factor 3: Threat intelligence matches
    if (device.last_ip) {
      try {
        const tiMatch = await threatIntelService.checkIndicator(device.last_ip);
        if (tiMatch) {
          const tiRisk = (tiMatch.threat_score || 0) / 100;
          riskScore += tiRisk * 0.3;
          factors.push(`Threat intel match: ${tiMatch.category} (${tiMatch.severity})`);
        }
      } catch (err) {
        logger.debug('Could not check threat intel for risk calculation', err.message);
      }
    }

    // Factor 4: Device status
    if (device.status === 'offline') {
      riskScore += 0.1;
      factors.push('Device offline');
    } else if (device.status === 'degraded') {
      riskScore += 0.15;
      factors.push('Device degraded');
    }

    // Factor 5: Stale heartbeat
    if (device.last_heartbeat) {
      const hoursSinceHeartbeat = (Date.now() - new Date(device.last_heartbeat).getTime()) / (1000 * 60 * 60);
      if (hoursSinceHeartbeat > 1) {
        riskScore += 0.1 * Math.min(hoursSinceHeartbeat, 5);
        factors.push(`Stale heartbeat (${Math.round(hoursSinceHeartbeat)}h)`);
      }
    }

    // Factor 6: New device
    if (device.first_seen && device.last_seen && 
        (new Date(device.last_seen).getTime() - new Date(device.first_seen).getTime()) < 24 * 60 * 60 * 1000) {
      riskScore += 0.1;
      factors.push('New device (<24h)');
    }

    const finalScore = Math.min(riskScore, 1.0);
    return {
      score: Math.round(finalScore * 100) / 100,
      factors: factors.length ? factors : ['No significant risk factors']
    };
  }

  async getOrCreateDevice(deviceId) {
    if (db && db.query) {
      const result = await db.query('SELECT * FROM devices WHERE device_id = $1', [deviceId]);
      if (result.rows.length > 0) {
        return result.rows[0];
      }
    }
    return deviceRegistry.get(deviceId) || null;
  }

  async registerAndEvaluate(userId, deviceId, metadata, ip) {
    if (!deviceId) return { error: "No device ID provided" };

    const now = Date.now();

    const isNewDevice = !(await this.getOrCreateDevice(deviceId));

    let deviceRec = {};
    if (isNewDevice) {
      deviceRec = {
        id: crypto.randomUUID(),
        device_id: deviceId,
        user_id: userId,
        device_name: metadata.deviceName || `Device-${deviceId.substring(0, 8)}`,
        device_type: metadata.deviceType || 'unknown',
        os: metadata.os || 'unknown',
        os_version: metadata.osVersion || 'unknown',
        agent_version: metadata.agentVersion || 'unknown',
        ip_addresses: [ip],
        last_ip: ip,
        timezone: metadata.timezone || 'unknown',
        user_agents: [metadata.userAgent || 'unknown'],
        labels: metadata.labels || [],
        metadata: metadata,
        status: 'online',
        health_status: 'healthy',
        risk_score: 0,
        risk_factors: [],
        first_seen: new Date(now).toISOString(),
        last_seen: new Date(now).toISOString(),
        last_heartbeat: new Date(now).toISOString(),
        registered_at: new Date(now).toISOString()
      };
    } else {
      deviceRec = await this.getOrCreateDevice(deviceId);
      
      // Heuristic 1: Multiple Users on One Device
      if (userId !== 'anonymous' && deviceRec.user_id && deviceRec.user_id !== userId) {
        deviceRec.user_id = userId;
      }

      // Heuristic 2: Inconsistent Timezone
      if (metadata.timezone && metadata.timezone !== deviceRec.timezone) {
         deviceRec.timezone = metadata.timezone;
      }

      // Heuristic 3: Mismatching User-Agent
      if (metadata.userAgent && !deviceRec.user_agents?.includes(metadata.userAgent)) {
         if (!deviceRec.user_agents) deviceRec.user_agents = [];
         deviceRec.user_agents.push(metadata.userAgent);
      }

      // Heuristic 4: New IP
      if (!deviceRec.ip_addresses?.includes(ip)) {
        if (!deviceRec.ip_addresses) deviceRec.ip_addresses = [];
        deviceRec.ip_addresses.push(ip);
        deviceRec.last_ip = ip;
      }

      deviceRec.last_seen = new Date(now).toISOString();
      deviceRec.last_heartbeat = new Date(now).toISOString();
      deviceRec.status = 'online';
      deviceRec.health_status = 'healthy';
      deviceRec.metadata = { ...deviceRec.metadata, ...metadata };
    }

    // Calculate comprehensive risk score
    const riskCalculation = await this.calculateRiskScore(deviceRec);
    deviceRec.risk_score = riskCalculation.score;
    deviceRec.risk_factors = riskCalculation.factors;

    // Persist to database
    if (db && db.query) {
      try {
        if (isNewDevice) {
          await db.query(`
            INSERT INTO devices (id, device_id, user_id, device_name, device_type, os, os_version, agent_version, 
              ip_addresses, last_ip, timezone, user_agents, labels, metadata, status, health_status, 
              risk_score, risk_factors, first_seen, last_seen, last_heartbeat, registered_at)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$20,$20)
            ON CONFLICT (device_id) DO UPDATE SET
              user_id = EXCLUDED.user_id,
              device_name = EXCLUDED.device_name,
              device_type = EXCLUDED.device_type,
              os = EXCLUDED.os,
              os_version = EXCLUDED.os_version,
              agent_version = EXCLUDED.agent_version,
              ip_addresses = EXCLUDED.ip_addresses,
              last_ip = EXCLUDED.last_ip,
              timezone = EXCLUDED.timezone,
              user_agents = EXCLUDED.user_agents,
              labels = EXCLUDED.labels,
              metadata = EXCLUDED.metadata,
              status = EXCLUDED.status,
              health_status = EXCLUDED.health_status,
              risk_score = EXCLUDED.risk_score,
              risk_factors = EXCLUDED.risk_factors,
              last_seen = EXCLUDED.last_seen,
              last_heartbeat = EXCLUDED.last_heartbeat,
              updated_at = NOW()
          `, [
            deviceRec.id, deviceRec.device_id, deviceRec.user_id, deviceRec.device_name,
            deviceRec.device_type, deviceRec.os, deviceRec.os_version, deviceRec.agent_version,
            deviceRec.ip_addresses, deviceRec.last_ip, deviceRec.timezone, deviceRec.user_agents,
            deviceRec.labels, JSON.stringify(deviceRec.metadata), deviceRec.status,
            deviceRec.health_status, deviceRec.risk_score, JSON.stringify(deviceRec.risk_factors),
            deviceRec.first_seen
          ]);
        } else {
          await db.query(`
            UPDATE devices SET
              user_id = $2, device_name = $3, device_type = $4, os = $5, os_version = $6, agent_version = $7,
              ip_addresses = $8, last_ip = $9, timezone = $10, user_agents = $11, labels = $12,
              metadata = $13, status = $14, health_status = $15, risk_score = $16, risk_factors = $17,
              last_seen = $18, last_heartbeat = $19, updated_at = NOW()
            WHERE device_id = $1
          `, [
            deviceId, deviceRec.user_id, deviceRec.device_name, deviceRec.device_type,
            deviceRec.os, deviceRec.os_version, deviceRec.agent_version,
            deviceRec.ip_addresses, deviceRec.last_ip, deviceRec.timezone, deviceRec.user_agents,
            deviceRec.labels, JSON.stringify(deviceRec.metadata), deviceRec.status,
            deviceRec.health_status, deviceRec.risk_score, JSON.stringify(deviceRec.risk_factors),
            deviceRec.last_seen, deviceRec.last_heartbeat
          ]);
        }

        // Record heartbeat
        await db.query(`
          INSERT INTO device_heartbeats (id, device_id, ip_address, metadata)
          VALUES ($1, $2, $3, $4)
        `, [crypto.randomUUID(), deviceId, ip, JSON.stringify(metadata)]);

      } catch (err) {
        logger.warn('Database unavailable for device persistence, using in-memory fallback', err.message);
        deviceRegistry.set(deviceId, deviceRec);
      }
    } else {
      deviceRegistry.set(deviceId, deviceRec);
    }

    // Emit Socket.IO event
    if (socketIo) {
      socketIo.emit('device:registered', { deviceId, device: deviceRec, isNew: isNewDevice });
    }

    logAudit('DEVICE_REGISTERED', 'SUCCESS', userId || 'system', { 
      deviceId, isNew: isNewDevice, riskScore: deviceRec.risk_score 
    });

    // Alert on high risk
    if (deviceRec.risk_score >= 0.7) {
      await queueService.publish('HIGH_RISK_DEVICE', {
        userId,
        deviceId,
        reasons: deviceRec.risk_factors,
        score: deviceRec.risk_score,
        ip
      });
    }

    return {
      device: this.formatDeviceResponse(deviceRec),
      isNew: isNewDevice,
      score: deviceRec.risk_score,
      reasons: deviceRec.risk_factors?.length ? deviceRec.risk_factors : ["Normal device usage patterns"]
    };
  }

  async receiveHeartbeat(deviceId, ip, metadata = {}) {
    const now = Date.now();
    let deviceRec = await this.getOrCreateDevice(deviceId);
    
    if (!deviceRec) {
      return { error: "Device not registered" };
    }

    deviceRec.last_heartbeat = new Date(now).toISOString();
    deviceRec.last_seen = new Date(now).toISOString();
    deviceRec.status = 'online';
    deviceRec.health_status = 'healthy';
    
    if (ip) {
      deviceRec.last_ip = ip;
      if (!deviceRec.ip_addresses?.includes(ip)) {
        if (!deviceRec.ip_addresses) deviceRec.ip_addresses = [];
        deviceRec.ip_addresses.push(ip);
      }
    }
    
    if (metadata.userAgent && !deviceRec.user_agents?.includes(metadata.userAgent)) {
      if (!deviceRec.user_agents) deviceRec.user_agents = [];
      deviceRec.user_agents.push(metadata.userAgent);
    }
    
    deviceRec.metadata = { ...deviceRec.metadata, ...metadata };

    // Recalculate risk
    const riskCalculation = await this.calculateRiskScore(deviceRec);
    deviceRec.risk_score = riskCalculation.score;
    deviceRec.risk_factors = riskCalculation.factors;

    // Persist
    if (db && db.query) {
      try {
        await db.query(`
          UPDATE devices SET
            last_heartbeat = $2, last_seen = $3, last_ip = $4, status = $5, health_status = $6,
            risk_score = $7, risk_factors = $8, metadata = $9, updated_at = NOW()
          WHERE device_id = $1
        `, [
          deviceId, deviceRec.last_heartbeat, deviceRec.last_seen, deviceRec.last_ip,
          deviceRec.status, deviceRec.health_status, deviceRec.risk_score,
          JSON.stringify(deviceRec.risk_factors), JSON.stringify(deviceRec.metadata)
        ]);

        await db.query(`
          INSERT INTO device_heartbeats (id, device_id, ip_address, metadata)
          VALUES ($1, $2, $3, $4)
        `, [crypto.randomUUID(), deviceId, ip || 'unknown', JSON.stringify(metadata)]);

      } catch (err) {
        logger.warn('Database unavailable for heartbeat persistence', err.message);
        deviceRegistry.set(deviceId, deviceRec);
      }
    } else {
      deviceRegistry.set(deviceId, deviceRec);
    }

    // Emit Socket.IO event
    if (socketIo) {
      socketIo.emit('device:heartbeat', { deviceId, device: this.formatDeviceResponse(deviceRec) });
    }

    return { success: true, device: this.formatDeviceResponse(deviceRec) };
  }

  formatDeviceResponse(device) {
    return {
      id: device.id || device.device_id,
      device_id: device.device_id,
      user_id: device.user_id,
      device_name: device.device_name,
      device_type: device.device_type,
      os: device.os,
      os_version: device.os_version,
      agent_version: device.agent_version,
      ip_addresses: device.ip_addresses,
      last_ip: device.last_ip,
      timezone: device.timezone,
      user_agents: device.user_agents,
      labels: device.labels,
      metadata: device.metadata,
      status: device.status,
      health_status: device.health_status,
      risk_score: device.risk_score,
      risk_factors: device.risk_factors,
      first_seen: device.first_seen,
      last_seen: device.last_seen,
      last_heartbeat: device.last_heartbeat,
      registered_at: device.registered_at,
      deactivated_at: device.deactivated_at,
      deactivated_by: device.deactivated_by
    };
  }

  async listDevices(filters = {}, pagination = {}) {
    const { page = 1, limit = 20 } = pagination;
    const offset = (page - 1) * limit;
    const whereClauses = [];
    const params = [];
    let paramIndex = 1;

    if (filters.status) {
      whereClauses.push(`status = $${paramIndex++}`);
      params.push(filters.status);
    }
    if (filters.health_status) {
      whereClauses.push(`health_status = $${paramIndex++}`);
      params.push(filters.health_status);
    }
    if (filters.device_type) {
      whereClauses.push(`device_type = $${paramIndex++}`);
      params.push(filters.device_type);
    }
    if (filters.user_id) {
      whereClauses.push(`user_id = $${paramIndex++}`);
      params.push(filters.user_id);
    }
    if (filters.organization_id) {
      whereClauses.push(`organization_id = $${paramIndex++}`);
      params.push(filters.organization_id);
    }
    if (filters.search) {
      whereClauses.push(`(device_id ILIKE $${paramIndex} OR device_name ILIKE $${paramIndex} OR user_id ILIKE $${paramIndex})`);
      params.push(`%${filters.search}%`);
      paramIndex++;
    }
    if (filters.min_risk_score !== undefined) {
      whereClauses.push(`risk_score >= $${paramIndex++}`);
      params.push(filters.min_risk_score);
    }
    if (filters.max_risk_score !== undefined) {
      whereClauses.push(`risk_score <= $${paramIndex++}`);
      params.push(filters.max_risk_score);
    }

    const whereClause = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const sortField = filters.sort || 'last_seen';
    const sortOrder = filters.order === 'asc' ? 'ASC' : 'DESC';

    let devices = [];
    let total = 0;

    if (db && db.query) {
      try {
        const countResult = await db.query(`SELECT COUNT(*) FROM devices ${whereClause}`, params);
        total = parseInt(countResult.rows[0].count, 10);

        params.push(limit, offset);
        const result = await db.query(
          `SELECT * FROM devices ${whereClause} ORDER BY ${sortField} ${sortOrder} LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
          params
        );
        devices = result.rows.map(d => this.formatDeviceResponse(d));
      } catch (err) {
        logger.warn('Database unavailable for device listing, using in-memory', err.message);
        // Fallback to in-memory
        let filtered = Array.from(deviceRegistry.values());
        if (filters.status) filtered = filtered.filter(d => d.status === filters.status);
        if (filters.health_status) filtered = filtered.filter(d => d.health_status === filters.health_status);
        if (filters.device_type) filtered = filtered.filter(d => d.device_type === filters.device_type);
        if (filters.user_id) filtered = filtered.filter(d => d.user_id === filters.user_id);
        if (filters.search) {
          const search = filters.search.toLowerCase();
          filtered = filtered.filter(d => 
            d.device_id.toLowerCase().includes(search) ||
            d.device_name?.toLowerCase().includes(search) ||
            d.user_id?.toLowerCase().includes(search)
          );
        }
        total = filtered.length;
        devices = filtered.slice(offset, offset + limit).map(d => this.formatDeviceResponse(d));
      }
    } else {
      // In-memory fallback
      let filtered = Array.from(deviceRegistry.values());
      if (filters.status) filtered = filtered.filter(d => d.status === filters.status);
      if (filters.health_status) filtered = filtered.filter(d => d.health_status === filters.health_status);
      if (filters.device_type) filtered = filtered.filter(d => d.device_type === filters.device_type);
      if (filters.user_id) filtered = filtered.filter(d => d.user_id === filters.user_id);
      if (filters.search) {
        const search = filters.search.toLowerCase();
        filtered = filtered.filter(d => 
          d.device_id.toLowerCase().includes(search) ||
          d.device_name?.toLowerCase().includes(search) ||
          d.user_id?.toLowerCase().includes(search)
        );
      }
      total = filtered.length;
      devices = filtered.slice(offset, offset + limit).map(d => this.formatDeviceResponse(d));
    }

    return {
      devices,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  async getDevice(deviceId) {
    const device = await this.getOrCreateDevice(deviceId);
    if (!device) return null;
    return this.formatDeviceResponse(device);
  }

  async updateDevice(deviceId, updates, updatedBy) {
    const device = await this.getOrCreateDevice(deviceId);
    if (!device) return null;

    const allowedFields = [
      'device_name', 'device_type', 'os', 'os_version', 'agent_version',
      'timezone', 'labels', 'metadata', 'organization_id'
    ];

    for (const key of allowedFields) {
      if (updates[key] !== undefined) {
        device[key] = updates[key];
      }
    }

    device.updated_at = new Date().toISOString();

    // Persist
    if (db && db.query) {
      try {
        const setClause = [];
        const values = [deviceId];
        let paramIndex = 2;

        for (const key of allowedFields) {
          if (updates[key] !== undefined) {
            setClause.push(`${key} = $${paramIndex++}`);
            values.push(updates[key]);
          }
        }
        setClause.push('updated_at = NOW()');

        await db.query(
          `UPDATE devices SET ${setClause.join(', ')} WHERE device_id = $1`,
          values
        );
      } catch (err) {
        logger.warn('Database unavailable for device update', err.message);
        deviceRegistry.set(deviceId, device);
      }
    } else {
      deviceRegistry.set(deviceId, device);
    }

    // Emit Socket.IO event
    if (socketIo) {
      socketIo.emit('device:updated', { deviceId, device: this.formatDeviceResponse(device), updatedBy });
    }

    logAudit('DEVICE_UPDATED', 'SUCCESS', updatedBy, { deviceId, changes: updates });

    return this.formatDeviceResponse(device);
  }

  async deactivateDevice(deviceId, deactivatedBy) {
    const device = await this.getOrCreateDevice(deviceId);
    if (!device) return null;

    device.status = 'inactive';
    device.deactivated_at = new Date().toISOString();
    device.deactivated_by = deactivatedBy;
    device.updated_at = new Date().toISOString();

    // Persist
    if (db && db.query) {
      try {
        await db.query(`
          UPDATE devices SET 
            status = 'inactive', deactivated_at = NOW(), deactivated_by = $2, updated_at = NOW()
          WHERE device_id = $1
        `, [deviceId, deactivatedBy]);
      } catch (err) {
        logger.warn('Database unavailable for device deactivation', err.message);
        deviceRegistry.set(deviceId, device);
      }
    } else {
      deviceRegistry.set(deviceId, device);
    }

    // Emit Socket.IO event
    if (socketIo) {
      socketIo.emit('device:deactivated', { deviceId, deactivatedBy });
    }

    logAudit('DEVICE_DEACTIVATED', 'SUCCESS', deactivatedBy, { deviceId });

    return this.formatDeviceResponse(device);
  }

  async getDeviceStats() {
    let devices = [];
    
    if (db && db.query) {
      try {
        const result = await db.query('SELECT status, health_status, risk_score, device_type FROM devices');
        devices = result.rows;
      } catch (err) {
        logger.warn('Database unavailable for device stats', err.message);
        devices = Array.from(deviceRegistry.values());
      }
    } else {
      devices = Array.from(deviceRegistry.values());
    }

    const stats = {
      total: devices.length,
      byStatus: {},
      byHealthStatus: {},
      byDeviceType: {},
      highRiskCount: 0,
      avgRiskScore: 0,
      onlineCount: 0,
      withActiveAlerts: 0
    };

    let riskSum = 0;
    for (const d of devices) {
      stats.byStatus[d.status] = (stats.byStatus[d.status] || 0) + 1;
      stats.byHealthStatus[d.health_status] = (stats.byHealthStatus[d.health_status] || 0) + 1;
      stats.byDeviceType[d.device_type] = (stats.byDeviceType[d.device_type] || 0) + 1;
      if (d.status === 'online') stats.onlineCount++;
      if (d.risk_score >= 0.7) stats.highRiskCount++;
      riskSum += parseFloat(d.risk_score || 0);
    }
    stats.avgRiskScore = devices.length > 0 ? riskSum / devices.length : 0;

    return stats;
  }

  async getDeviceAlerts(deviceId) {
    const device = await this.getOrCreateDevice(deviceId);
    if (!device) return [];

    if (db && db.query) {
      try {
        const result = await db.query(`
          SELECT * FROM alerts 
          WHERE target_user = $1 OR source_ip = ANY($2)
          ORDER BY created_at DESC
          LIMIT 50
        `, [device.user_id, device.ip_addresses || []]);
        return result.rows;
      } catch (err) {
        logger.warn('Could not fetch device alerts', err.message);
      }
    }
    return [];
  }

  async getDeviceIncidents(deviceId) {
    const device = await this.getOrCreateDevice(deviceId);
    if (!device) return [];

    if (db && db.query) {
      try {
        const result = await db.query(`
          SELECT * FROM incidents 
          WHERE user = $1
          ORDER BY timestamp DESC
          LIMIT 50
        `, [device.user_id]);
        return result.rows;
      } catch (err) {
        logger.warn('Could not fetch device incidents', err.message);
      }
    }
    return [];
  }

  async getDeviceScanHistory(deviceId) {
    const device = await this.getOrCreateDevice(deviceId);
    if (!device) return [];

    if (db && db.query) {
      try {
        const result = await db.query(`
          SELECT sj.*, se.started_at, se.completed_at, se.status as execution_status
          FROM scan_jobs sj
          JOIN device_scans ds ON sj.id = ds.scan_job_id
          LEFT JOIN scan_executions se ON sj.id = se.scan_job_id
          WHERE ds.device_id = $1
          ORDER BY sj.created_at DESC
          LIMIT 50
        `, [deviceId]);
        return result.rows;
      } catch (err) {
        logger.warn('Could not fetch device scan history', err.message);
      }
    }
    return [];
  }

  async getDeviceRiskDetails(deviceId) {
    const device = await this.getOrCreateDevice(deviceId);
    if (!device) return null;

    const riskCalculation = await this.calculateRiskScore(device);
    
    return {
      device_id: deviceId,
      risk_score: device.risk_score,
      risk_level: device.risk_score >= 0.7 ? 'critical' : device.risk_score >= 0.5 ? 'high' : device.risk_score >= 0.3 ? 'medium' : 'low',
      factors: riskCalculation.factors,
      calculated_at: new Date().toISOString()
    };
  }
}

module.exports = new DeviceService();