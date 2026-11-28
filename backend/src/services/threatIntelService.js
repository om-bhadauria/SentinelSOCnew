const db = require('../db');
const crypto = require('crypto');
const logger = require('../utils/logger');
const { logAudit } = require('../utils/auditLogger');

// In-memory fallback stores
const memoryIndicators = new Map();
const memorySources = new Map();
const memoryIngestionLogs = [];
const memoryEnrichmentLogs = [];

class ThreatIntelService {
  constructor() {
    this.vtService = require('./vtService');
    this.openPhishLoader = require('./openPhishLoader');
    this.ingestionQueue = [];
    this.enrichmentQueue = [];
    this.processing = false;
    this.io = null;
  }

  _logDbError(operation, err) {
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
    logger.error(`ThreatIntel DB error in ${operation}:`, errorMeta);
  }

  setSocketIo(ioInstance) {
    this.io = ioInstance;
    logger.info('Socket.io attached to Threat Intel Service.');
  }

  _emit(event, data) {
    if (this.io) {
      this.io.emit(event, data);
    }
  }

  // ==================== Indicator Type Detection ====================

  detectIndicatorType(value) {
    if (!value) return 'unknown';

    // IPv4
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(value)) {
      const parts = value.split('.').map(Number);
      if (parts.every(p => p >= 0 && p <= 255)) return 'ipv4';
    }

    // IPv6
    if (/^([0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}$/.test(value)) {
      return 'ipv6';
    }

    // Hash (MD5, SHA1, SHA256)
    if (/^[a-fA-F0-9]{32}$/.test(value)) return 'hash_md5';
    if (/^[a-fA-F0-9]{40}$/.test(value)) return 'hash_sha1';
    if (/^[a-fA-F0-9]{64}$/.test(value)) return 'hash_sha256';

    // URL
    try {
      new URL(value.startsWith('http') ? value : `http://${value}`);
      return 'url';
    } catch (err) {
      // Not a valid URL
    }

    // Domain (including subdomains)
    if (/^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z]{2,})+$/.test(value)) {
      return 'domain';
    }

    return 'unknown';
  }

  // ==================== Indicator Normalization ====================

  normalizeIndicator(rawIndicator, source, rawData = {}) {
    const value = rawIndicator.value || rawIndicator.indicator || rawIndicator.url || rawIndicator.ip || rawIndicator.domain;
    if (!value) return null;

    const normalizedValue = value.trim().toLowerCase();
    const type = rawIndicator.type || this.detectIndicatorType(normalizedValue);

    return {
      value: normalizedValue,
      type,
      category: rawIndicator.category || this.inferCategory(type, rawData),
      severity: rawIndicator.severity || 'unknown',
      confidence: rawIndicator.confidence ?? 50,
      source: source || 'unknown',
      first_seen: rawIndicator.first_seen ? new Date(rawIndicator.first_seen).toISOString() : new Date().toISOString(),
      last_seen: rawIndicator.last_seen ? new Date(rawIndicator.last_seen).toISOString() : new Date().toISOString(),
      expiry: rawIndicator.expiry ? new Date(rawIndicator.expiry).toISOString() : null,
      tags: Array.isArray(rawIndicator.tags) ? rawIndicator.tags : [],
      raw_data: rawData,
      reputation_score: rawIndicator.reputation_score ?? 0,
      threat_score: rawIndicator.threat_score ?? 0,
      false_positive: rawIndicator.false_positive ?? false,
    };
  }

  inferCategory(type, rawData) {
    const categories = {
      phishing: ['phishing', 'credential_theft', 'credential_stuffing'],
      malware: ['malware', 'trojan', 'ransomware', 'botnet', 'dropper'],
      botnet: ['botnet', 'c2', 'command_control'],
      c2: ['c2', 'command_control', 'beacon'],
      exploit: ['exploit', 'vulnerability', 'rce', 'injection'],
      suspicious: ['suspicious', 'anomalous', 'tor', 'proxy', 'vpn'],
    };

    const rawStr = JSON.stringify(rawData).toLowerCase();
    for (const [cat, keywords] of Object.entries(categories)) {
      if (keywords.some(k => rawStr.includes(k))) return cat;
    }

    // Infer from type
    if (type === 'phishing' || type === 'url') return 'phishing';
    if (type === 'hash_md5' || type === 'hash_sha1' || type === 'hash_sha256') return 'malware';
    if (type === 'ipv4' || type === 'ipv6') return 'suspicious';

    return 'suspicious';
  }

  // ==================== Indicator CRUD ====================

  async upsertIndicator(indicator) {
    const normalized = this.normalizeIndicator(indicator, indicator.source);
    if (!normalized) return null;

    try {
      // Check if indicator exists
      const existing = await this.getIndicatorByValue(normalized.value);

      if (existing) {
        // Update existing
        const updated = await this.updateIndicator(existing.id, {
          ...normalized,
          last_seen: new Date().toISOString(),
          threat_score: Math.max(existing.threat_score, normalized.threat_score),
          confidence: Math.max(existing.confidence, normalized.confidence),
          tags: [...new Set([...(existing.tags || []), ...(normalized.tags || [])])],
          raw_data: { ...existing.raw_data, ...normalized.raw_data },
        });
        return updated;
      } else {
        // Insert new
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        
        if (db && db.query) {
          try {
            await db.query(`
              INSERT INTO threat_indicators 
              (id, value, type, category, severity, confidence, source, first_seen, last_seen, expiry, tags, raw_data, reputation_score, threat_score, false_positive, created_at, updated_at)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
            `, [
              id,
              normalized.value,
              normalized.type,
              normalized.category,
              normalized.severity,
              normalized.confidence,
              normalized.source,
              normalized.first_seen,
              normalized.last_seen,
              normalized.expiry,
              normalized.tags,  // Pass as JavaScript array for PostgreSQL TEXT[]
              JSON.stringify(normalized.raw_data),
              normalized.reputation_score,
              normalized.threat_score,
              normalized.false_positive,
              now,
              now,
            ]);

            await logAudit('THREAT_INTEL_INDICATOR_CREATED', 'SUCCESS', 'system', {
              indicatorId: id,
              value: normalized.value,
              type: normalized.type,
              source: normalized.source,
            });

            this._emit('threat:intel:indicator_created', { ...normalized, id, created_at: now, updated_at: now });

            return { ...normalized, id, created_at: now, updated_at: now };
          } catch (err) {
            this._logDbError('upsertIndicator INSERT', err);
            // Fall through to in-memory fallback
          }
        }

        // In-memory fallback
        const indicatorRecord = { ...normalized, id, created_at: now, updated_at: now };
        memoryIndicators.set(normalized.value.toLowerCase(), indicatorRecord);
        logger.info(`In-memory upsert indicator: ${id}`);
        return indicatorRecord;
      }
    } catch (err) {
      this._logDbError('upsertIndicator', err);
      throw err;
    }
  }

  async getIndicatorByValue(value) {
    const lowerValue = value.toLowerCase();
    if (db && db.query) {
      try {
        const result = await db.query(
          'SELECT * FROM threat_indicators WHERE value = $1',
          [lowerValue]
        );
        if (result && result.rows && result.rows.length === 0) return null;
        if (result && result.rows && result.rows.length > 0) {
          return this.parseIndicatorRow(result.rows[0]);
        }
      } catch (err) {
        this._logDbError('getIndicatorByValue', err);
        // Fall through to in-memory
      }
    }
    // In-memory fallback
    return memoryIndicators.get(lowerValue) || null;
  }

  async getIndicatorById(id) {
    if (db && db.query) {
      try {
        const result = await db.query('SELECT * FROM threat_indicators WHERE id = $1', [id]);
        if (result && result.rows && result.rows.length === 0) return null;
        if (result && result.rows && result.rows.length > 0) {
          return this.parseIndicatorRow(result.rows[0]);
        }
      } catch (err) {
        this._logDbError('getIndicatorById', err);
        // Fall through to in-memory
      }
    }
    // In-memory fallback: search by id
    for (const indicator of memoryIndicators.values()) {
      if (indicator.id === id) return indicator;
    }
    return null;
  }

  async updateIndicator(id, updates) {
    const allowedFields = [
      'value', 'type', 'category', 'severity', 'confidence', 'source',
      'last_seen', 'expiry', 'tags', 'raw_data', 'reputation_score',
      'threat_score', 'false_positive'
    ];

    const setClause = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        setClause.push(`${key} = $${paramIndex++}`);
        if (key === 'raw_data') {
          values.push(JSON.stringify(value));
        } else {
          // tags is PostgreSQL TEXT[] array - pass JavaScript array directly
          values.push(value);
        }
      }
    }

    if (setClause.length === 0) return this.getIndicatorById(id);

    setClause.push(`updated_at = $${paramIndex++}`);
    values.push(new Date().toISOString());
    values.push(id);

    try {
      await db.query(
        `UPDATE threat_indicators SET ${setClause.join(', ')} WHERE id = $${paramIndex}`,
        values
      );

      await logAudit('THREAT_INTEL_INDICATOR_UPDATED', 'SUCCESS', 'system', {
        indicatorId: id,
        changes: Object.keys(updates),
      });

      const updated = await this.getIndicatorById(id);
      this._emit('threat:intel:indicator_updated', updated);
      return updated;
    } catch (err) {
      this._logDbError('updateIndicator', err);
      // Fall through to in-memory fallback
    }

    // In-memory fallback
    for (const [key, indicator] of memoryIndicators.entries()) {
      if (indicator.id === id) {
        const updatedIndicator = { ...indicator, ...updates, updated_at: new Date().toISOString() };
        // Handle fields
        if (updates.tags) updatedIndicator.tags = updates.tags;
        if (updates.raw_data) updatedIndicator.raw_data = updates.raw_data;
        memoryIndicators.set(key, updatedIndicator);
        this._emit('threat:intel:indicator_updated', updatedIndicator);
        return updatedIndicator;
      }
    }
    return null;
  }

  async deleteIndicator(id) {
    if (db && db.query) {
      try {
        await db.query('DELETE FROM threat_indicators WHERE id = $1', [id]);
        await logAudit('THREAT_INTEL_INDICATOR_DELETED', 'SUCCESS', 'system', { indicatorId: id });
        return true;
      } catch (err) {
        this._logDbError('deleteIndicator', err);
        // Fall through to in-memory fallback
      }
    }
    // In-memory fallback
    for (const [key, indicator] of memoryIndicators.entries()) {
      if (indicator.id === id) {
        memoryIndicators.delete(key);
        return true;
      }
    }
    return false;
  }

  parseIndicatorRow(row) {
    let tags = row.tags;
    if (tags && typeof tags === 'string') {
      try {
        tags = JSON.parse(tags);
      } catch {
        tags = [];
      }
    } else if (!Array.isArray(tags)) {
      tags = [];
    }
    return {
      ...row,
      tags,
      raw_data: row.raw_data ? (typeof row.raw_data === 'string' ? JSON.parse(row.raw_data) : row.raw_data) : {},
    };
  }

  // ==================== Indicator Query/Listing ====================

  async listIndicators(options = {}) {
    const {
      page = 1,
      limit = 50,
      type,
      category,
      severity,
      source,
      minConfidence,
      maxConfidence,
      minThreatScore,
      maxThreatScore,
      search,
      sortBy = 'last_seen',
      sortOrder = 'DESC',
      includeFalsePositives = false,
    } = options;

    const where = [];
    const params = [];
    let paramIndex = 1;

    if (!includeFalsePositives) {
      where.push(`false_positive = FALSE`);
    }

    if (type) {
      where.push(`type = $${paramIndex++}`);
      params.push(type);
    }
    if (category) {
      where.push(`category = $${paramIndex++}`);
      params.push(category);
    }
    if (severity) {
      where.push(`severity = $${paramIndex++}`);
      params.push(severity);
    }
    if (source) {
      where.push(`source = $${paramIndex++}`);
      params.push(source);
    }
    if (minConfidence !== undefined) {
      where.push(`confidence >= $${paramIndex++}`);
      params.push(minConfidence);
    }
    if (maxConfidence !== undefined) {
      where.push(`confidence <= $${paramIndex++}`);
      params.push(maxConfidence);
    }
    if (minThreatScore !== undefined) {
      where.push(`threat_score >= $${paramIndex++}`);
      params.push(minThreatScore);
    }
    if (maxThreatScore !== undefined) {
      where.push(`threat_score <= $${paramIndex++}`);
      params.push(maxThreatScore);
    }
    if (search) {
      where.push(`(value ILIKE $${paramIndex} OR tags::text ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    // Validate sortBy
    const allowedSortFields = ['value', 'type', 'category', 'severity', 'confidence', 'source', 'first_seen', 'last_seen', 'threat_score', 'created_at'];
    const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'last_seen';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    if (db && db.query) {
      try {
        // Count total
        const countResult = await db.query(
          `SELECT COUNT(*) FROM threat_indicators ${whereClause}`,
          params
        );
        const total = parseInt(countResult.rows[0].count);

        // Fetch data
        params.push(limit, (page - 1) * limit);
        const dataResult = await db.query(
          `SELECT * FROM threat_indicators ${whereClause} ORDER BY ${safeSortBy} ${safeSortOrder} LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
          params
        );

        return {
          data: dataResult.rows.map(r => this.parseIndicatorRow(r)),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        };
      } catch (err) {
        this._logDbError('listIndicators', err);
        // Fall through to in-memory fallback
      }
    }

    // In-memory fallback
    let filtered = Array.from(memoryIndicators.values());
    if (!includeFalsePositives) {
      filtered = filtered.filter(i => i.false_positive !== true);
    }
    if (type) filtered = filtered.filter(i => i.type === type);
    if (category) filtered = filtered.filter(i => i.category === category);
    if (severity) filtered = filtered.filter(i => i.severity === severity);
    if (source) filtered = filtered.filter(i => i.source === source);
    if (minConfidence !== undefined) filtered = filtered.filter(i => i.confidence >= minConfidence);
    if (maxConfidence !== undefined) filtered = filtered.filter(i => i.confidence <= maxConfidence);
    if (minThreatScore !== undefined) filtered = filtered.filter(i => i.threat_score >= minThreatScore);
    if (maxThreatScore !== undefined) filtered = filtered.filter(i => i.threat_score <= maxThreatScore);
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(i => 
        i.value.toLowerCase().includes(searchLower) || 
        JSON.stringify(i.tags).toLowerCase().includes(searchLower)
      );
    }

    // Sort
    const sortOrderMultiplier = safeSortOrder === 'ASC' ? 1 : -1;
    filtered.sort((a, b) => {
      const aVal = a[safeSortBy];
      const bVal = b[safeSortBy];
      if (aVal < bVal) return -1 * sortOrderMultiplier;
      if (aVal > bVal) return 1 * sortOrderMultiplier;
      return 0;
    });

    const total = filtered.length;
    const data = filtered.slice((page - 1) * limit, page * limit);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ==================== Statistics ====================

  async getStats() {
    if (db && db.query) {
      try {
        const result = await db.query(`
          SELECT 
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE severity = 'critical') as critical,
            COUNT(*) FILTER (WHERE severity = 'high') as high,
            COUNT(*) FILTER (WHERE severity = 'medium') as medium,
            COUNT(*) FILTER (WHERE severity = 'low') as low,
            COUNT(*) FILTER (WHERE severity = 'unknown') as unknown,
            COUNT(*) FILTER (WHERE false_positive = TRUE) as false_positives,
            COUNT(DISTINCT source) as sources,
            COUNT(DISTINCT type) as types,
            AVG(confidence)::int as avg_confidence,
            AVG(threat_score)::int as avg_threat_score,
            MAX(last_seen) as last_seen
          FROM threat_indicators
          WHERE false_positive = FALSE
        `);

        const byType = await db.query(`
          SELECT type, COUNT(*) as count
          FROM threat_indicators
          WHERE false_positive = FALSE
          GROUP BY type
          ORDER BY count DESC
        `);

        const byCategory = await db.query(`
          SELECT category, COUNT(*) as count
          FROM threat_indicators
          WHERE false_positive = FALSE
          GROUP BY category
          ORDER BY count DESC
        `);

        const bySource = await db.query(`
          SELECT source, COUNT(*) as count
          FROM threat_indicators
          WHERE false_positive = FALSE
          GROUP BY source
          ORDER BY count DESC
        `);

        return {
          ...result.rows[0],
          byType: byType.rows,
          byCategory: byCategory.rows,
          bySource: bySource.rows,
        };
      } catch (err) {
        this._logDbError('getStats', err);
        // Fall through to in-memory fallback
      }
    }

    // In-memory fallback
    const indicators = Array.from(memoryIndicators.values()).filter(i => i.false_positive !== true);
    const total = indicators.length;
    const critical = indicators.filter(i => i.severity === 'critical').length;
    const high = indicators.filter(i => i.severity === 'high').length;
    const medium = indicators.filter(i => i.severity === 'medium').length;
    const low = indicators.filter(i => i.severity === 'low').length;
    const unknown = indicators.filter(i => i.severity === 'unknown').length;
    const false_positives = Array.from(memoryIndicators.values()).filter(i => i.false_positive === true).length;
    const sources = [...new Set(indicators.map(i => i.source))].length;
    const types = [...new Set(indicators.map(i => i.type))].length;
    const avg_confidence = total > 0 ? Math.round(indicators.reduce((sum, i) => sum + (i.confidence || 0), 0) / total) : 0;
    const avg_threat_score = total > 0 ? Math.round(indicators.reduce((sum, i) => sum + (i.threat_score || 0), 0) / total) : 0;
    const last_seen = total > 0 ? indicators.reduce((max, i) => i.last_seen > max ? i.last_seen : max, '') : null;

    const byType = [...new Set(indicators.map(i => i.type))].map(type => ({
      type,
      count: indicators.filter(i => i.type === type).length
    })).sort((a, b) => b.count - a.count);

    const byCategory = [...new Set(indicators.map(i => i.category))].map(category => ({
      category,
      count: indicators.filter(i => i.category === category).length
    })).sort((a, b) => b.count - a.count);

    const bySource = [...new Set(indicators.map(i => i.source))].map(source => ({
      source,
      count: indicators.filter(i => i.source === source).length
    })).sort((a, b) => b.count - a.count);

    return {
      total, critical, high, medium, low, unknown, false_positives, sources, types,
      avg_confidence, avg_threat_score, last_seen,
      byType, byCategory, bySource,
    };
  }

  // ==================== Threat Scoring ====================

  calculateThreatScore(indicator, enrichmentResults = []) {
    let score = 0;
    let confidence = indicator.confidence || 50;

    // Base score from severity
    const severityScores = { critical: 90, high: 70, medium: 50, low: 20, unknown: 10 };
    score = severityScores[indicator.severity] || 10;

    // Source reliability
    const sourceScores = {
      virustotal: 25,
      urlhaus: 20,
      openphish: 15,
      abuseipdb: 20,
      alienvault: 15,
      internal: 30,
      manual: 20,
    };
    score += sourceScores[indicator.source] || 5;

    // Confidence factor
    score = Math.round(score * (confidence / 100));

    // Enrichment results
    for (const enrich of enrichmentResults) {
      if (enrich.status === 'success' && enrich.result) {
        const result = enrich.result;
        if (result.positives && result.total) {
          const ratio = result.positives / result.total;
          if (ratio > 0.5) score += 20;
          else if (ratio > 0.1) score += 10;
          else if (ratio > 0) score += 5;
        }
        if (result.malicious === true) score += 15;
        if (result.reputation && result.reputation < -50) score += 10;
      }
    }

    // Multiple source agreement bonus
    const uniqueSources = new Set([indicator.source, ...enrichmentResults.map(e => e.provider)]).size;
    if (uniqueSources >= 3) score += 10;
    else if (uniqueSources >= 2) score += 5;

    // Age factor (fresher = higher score)
    if (indicator.last_seen) {
      const ageHours = (Date.now() - new Date(indicator.last_seen).getTime()) / (1000 * 60 * 60);
      if (ageHours < 24) score += 10;
      else if (ageHours < 168) score += 5;
      else if (ageHours > 720) score -= 10; // Stale
    }

    // False positive penalty
    if (indicator.false_positive) score = Math.max(0, score - 50);

    return Math.min(100, Math.max(0, score));
  }

  // ==================== Source Management ====================

  async getSources() {
    if (db && db.query) {
      try {
        const result = await db.query('SELECT * FROM threat_intel_sources ORDER BY name');
        return result.rows;
      } catch (err) {
        this._logDbError('getSources', err);
        // Fall through to in-memory fallback
      }
    }
    // In-memory fallback
    return Array.from(memorySources.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  async upsertSource(source) {
    const id = source.id || crypto.randomUUID();
    const now = new Date().toISOString();

    if (db && db.query) {
      try {
        await db.query(`
          INSERT INTO threat_intel_sources (id, name, display_name, type, url, api_key_ref, enabled, status, config, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (name) DO UPDATE SET
            display_name = EXCLUDED.display_name,
            type = EXCLUDED.type,
            url = EXCLUDED.url,
            api_key_ref = EXCLUDED.api_key_ref,
            enabled = EXCLUDED.enabled,
            config = EXCLUDED.config,
            updated_at = EXCLUDED.updated_at
        `, [
          id,
          source.name,
          source.display_name,
          source.type || 'feed',
          source.url,
          source.api_key_ref,
          source.enabled !== false,
          source.status || 'unknown',
          JSON.stringify(source.config || {}),
          now,
          now,
        ]);
        return this.getSourceByName(source.name);
      } catch (err) {
        this._logDbError('upsertSource', err);
        // Fall through to in-memory fallback
      }
    }
    // In-memory fallback
    const sourceRecord = {
      id,
      name: source.name,
      display_name: source.display_name,
      type: source.type || 'feed',
      url: source.url,
      api_key_ref: source.api_key_ref,
      enabled: source.enabled !== false,
      status: source.status || 'unknown',
      config: JSON.stringify(source.config || {}),
      created_at: now,
      updated_at: now,
      indicator_count: 0,
      last_indicator_count: 0,
    };
    memorySources.set(source.name, sourceRecord);
    return sourceRecord;
  }

  async getSourceByName(name) {
    if (db && db.query) {
      try {
        const result = await db.query('SELECT * FROM threat_intel_sources WHERE name = $1', [name]);
        return result.rows[0] || null;
      } catch (err) {
        this._logDbError('getSourceByName', err);
        // Fall through to in-memory fallback
      }
    }
    // In-memory fallback
    return memorySources.get(name) || null;
  }

  async updateSourceStatus(name, status, error = null) {
    const now = new Date().toISOString();
    if (db && db.query) {
      try {
        if (status === 'active') {
          await db.query(
            `UPDATE threat_intel_sources SET status = $1, last_successful_update = $2, last_error = NULL, last_error_at = NULL, updated_at = $3 WHERE name = $4`,
            [status, now, now, name]
          );
        } else {
          await db.query(
            `UPDATE threat_intel_sources SET status = $1, last_error = $2, last_error_at = $3, updated_at = $4 WHERE name = $5`,
            [status, error, now, now, name]
          );
        }
      } catch (err) {
        this._logDbError('updateSourceStatus', err);
        // Fall through to in-memory fallback
      }
    }
    // In-memory fallback
    const source = memorySources.get(name);
    if (source) {
      source.status = status;
      source.updated_at = now;
      if (status === 'active') {
        source.last_successful_update = now;
        source.last_error = null;
        source.last_error_at = null;
      } else {
        source.last_error = error;
        source.last_error_at = now;
      }
    }
  }

  // ==================== Ingestion Logging ====================

  async logIngestion(log) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    if (db && db.query) {
      try {
        // threat_intel_ingestion_log does not have created_at column; uses started_at with default
        await db.query(`
          INSERT INTO threat_intel_ingestion_log (id, source_id, source_name, started_at, completed_at, status, indicators_processed, indicators_new, indicators_updated, indicators_skipped, errors, error_message, duration_ms)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        `, [
          id,
          log.source_id,
          log.source_name,
          log.started_at || now,
          log.completed_at,
          log.status,
          log.indicators_processed || 0,
          log.indicators_new || 0,
          log.indicators_updated || 0,
          log.indicators_skipped || 0,
          JSON.stringify(log.errors || []),
          log.error_message,
          log.duration_ms,
        ]);
        return id;
      } catch (err) {
        this._logDbError('logIngestion', err);
        // Fall through to in-memory fallback
      }
    }
    // In-memory fallback
    const logRecord = {
      id,
      source_id: log.source_id,
      source_name: log.source_name,
      started_at: log.started_at || now,
      completed_at: log.completed_at,
      status: log.status,
      indicators_processed: log.indicators_processed || 0,
      indicators_new: log.indicators_new || 0,
      indicators_updated: log.indicators_updated || 0,
      indicators_skipped: log.indicators_skipped || 0,
      errors: log.errors || [],
      error_message: log.error_message,
      duration_ms: log.duration_ms,
      created_at: now,
    };
    memoryIngestionLogs.unshift(logRecord);
    if (memoryIngestionLogs.length > 1000) memoryIngestionLogs.pop();
    return id;
  }

  async getIngestionLogs(limit = 50) {
    if (db && db.query) {
      try {
        const result = await db.query(
          `SELECT * FROM threat_intel_ingestion_log ORDER BY started_at DESC LIMIT $1`,
          [limit]
        );
        return result.rows;
      } catch (err) {
        this._logDbError('getIngestionLogs', err);
        // Fall through to in-memory fallback
      }
    }
    // In-memory fallback
    return memoryIngestionLogs.slice(0, limit);
  }

  // ==================== Enrichment Logging ====================

  async logEnrichment(log) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    if (db && db.query) {
      try {
        // threat_intel_enrichment_log does not have created_at column; uses started_at with default
        await db.query(`
          INSERT INTO threat_intel_enrichment_log (id, indicator_id, indicator_value, provider, started_at, completed_at, status, result, error_message, duration_ms)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `, [
          id,
          log.indicator_id,
          log.indicator_value,
          log.provider,
          log.started_at || now,
          log.completed_at,
          log.status,
          JSON.stringify(log.result || {}),
          log.error_message,
          log.duration_ms,
        ]);
        return id;
      } catch (err) {
        this._logDbError('logEnrichment', err);
        // Fall through to in-memory fallback
      }
    }
    // In-memory fallback
    const logRecord = {
      id,
      indicator_id: log.indicator_id,
      indicator_value: log.indicator_value,
      provider: log.provider,
      started_at: log.started_at || now,
      completed_at: log.completed_at,
      status: log.status,
      result: log.result || {},
      error_message: log.error_message,
      duration_ms: log.duration_ms,
      created_at: now,
    };
    memoryEnrichmentLogs.unshift(logRecord);
    if (memoryEnrichmentLogs.length > 1000) memoryEnrichmentLogs.pop();
    return id;
  }

  async getEnrichmentLogs(indicatorId = null, limit = 50) {
    if (db && db.query) {
      try {
        let query = 'SELECT * FROM threat_intel_enrichment_log';
        const params = [];
        if (indicatorId) {
          query += ' WHERE indicator_id = $1';
          params.push(indicatorId);
        }
        query += ' ORDER BY started_at DESC LIMIT $' + (params.length + 1);
        params.push(limit);

        const result = await db.query(query, params);
        return result.rows;
      } catch (err) {
        this._logDbError('getEnrichmentLogs', err);
        // Fall through to in-memory fallback
      }
    }
    // In-memory fallback
    let filtered = memoryEnrichmentLogs;
    if (indicatorId) {
      filtered = filtered.filter(l => l.indicator_id === indicatorId);
    }
    return filtered.slice(0, limit);
  }

  // ==================== OpenPhish Ingestion ====================

  async ingestOpenPhish() {
    const sourceName = 'openphish';
    const startTime = Date.now();
    const startedAt = new Date().toISOString();

    try {
      const source = await this.getSourceByName(sourceName);
      const sourceId = source?.id;

      await this.updateSourceStatus(sourceName, 'active');
      await this.logIngestion({
        source_id: sourceId,
        source_name: sourceName,
        started_at: startedAt,
        status: 'running',
      });

      // Load URLs from openphish loader
      await this.openPhishLoader.loadFromCsv(require('path').join(__dirname, '../../data/openphish.csv'));
      const urls = Array.from(this.openPhishLoader.maliciousUrls);

      let processed = 0;
      let newCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;
      const errors = [];

      for (const url of urls) {
        try {
          const indicator = {
            value: url,
            type: 'url',
            category: 'phishing',
            severity: 'high',
            confidence: 85,
            source: 'openphish',
            tags: ['phishing', 'openphish'],
            threat_score: 75,
            raw_data: { source: 'openphish', feed_url: 'openphish.com' },
          };

          const existing = await this.getIndicatorByValue(url);
          if (existing) {
            await this.updateIndicator(existing.id, {
              last_seen: new Date().toISOString(),
              tags: [...new Set([...(existing.tags || []), 'phishing', 'openphish'])],
              threat_score: Math.max(existing.threat_score, 75),
            });
            updatedCount++;
          } else {
            await this.upsertIndicator(indicator);
            newCount++;
          }
          processed++;
        } catch (err) {
          skippedCount++;
          errors.push({ url, error: err.message });
        }
      }

      const durationMs = Date.now() - startTime;
      const completedAt = new Date().toISOString();

      await this.logIngestion({
        source_id: sourceId,
        source_name: sourceName,
        started_at: startedAt,
        completed_at: completedAt,
        status: errors.length === 0 ? 'success' : errors.length < processed ? 'partial' : 'failed',
        indicators_processed: processed,
        indicators_new: newCount,
        indicators_updated: updatedCount,
        indicators_skipped: skippedCount,
        errors,
        duration_ms: durationMs,
      });

      await this.updateSourceStatus(sourceName, 'active');
      await this.updateSourceIndicators(sourceName, processed);

      this._emit('threat:intel:feed_updated', {
        source: sourceName,
        processed,
        new: newCount,
        updated: updatedCount,
        skipped: skippedCount,
        completed_at: completedAt,
      });

      logger.info(`OpenPhish ingestion complete: ${newCount} new, ${updatedCount} updated, ${skippedCount} skipped`);
      return { processed, newCount, updatedCount, skippedCount, errors };

    } catch (err) {
      logger.error('OpenPhish ingestion failed:', err.message);
      await this.updateSourceStatus(sourceName, 'error', err.message);
      await this.logIngestion({
        source_name: sourceName,
        started_at: startedAt,
        completed_at: new Date().toISOString(),
        status: 'failed',
        error_message: err.message,
        duration_ms: Date.now() - startTime,
      });
      throw err;
    }
  }

  async updateSourceIndicators(sourceName, count) {
    try {
      await db.query(
        `UPDATE threat_intel_sources SET indicator_count = $1, last_indicator_count = $2, updated_at = $3 WHERE name = $4`,
        [count, count, new Date().toISOString(), sourceName]
      );
    } catch (err) {
      logger.error('Failed to update source indicators:', err.message);
    }
  }

  // ==================== VirusTotal Enrichment ====================

  async enrichWithVirusTotal(indicatorId, indicatorValue, indicatorType) {
    const startTime = Date.now();
    const startedAt = new Date().toISOString();

    try {
      await this.logEnrichment({
        indicator_id: indicatorId,
        indicator_value: indicatorValue,
        provider: 'virustotal',
        started_at: startedAt,
        status: 'running',
      });

      let result;
      if (indicatorType === 'url') {
        result = await this.vtService.scanUrl(indicatorValue);
      } else {
        // For now, only URL scanning is implemented
        result = { note: 'Only URL scanning implemented' };
      }

      const durationMs = Date.now() - startTime;
      const completedAt = new Date().toISOString();

      await this.logEnrichment({
        indicator_id: indicatorId,
        indicator_value: indicatorValue,
        provider: 'virustotal',
        started_at: startedAt,
        completed_at: completedAt,
        status: 'success',
        result,
        duration_ms: durationMs,
      });

      // Update indicator with enrichment results
      if (result.positives !== undefined) {
        const threatScore = this.calculateThreatScoreFromVT(result);
        await this.updateIndicator(indicatorId, {
          last_enriched: completedAt,
          threat_score: threatScore,
          raw_data: { virustotal: result },
        });
      }

      return result;
    } catch (err) {
      const durationMs = Date.now() - startTime;
      await this.logEnrichment({
        indicator_id: indicatorId,
        indicator_value: indicatorValue,
        provider: 'virustotal',
        started_at: startedAt,
        completed_at: new Date().toISOString(),
        status: 'failed',
        error_message: err.message,
        duration_ms: durationMs,
      });
      logger.error(`VirusTotal enrichment failed for ${indicatorValue}:`, err.message);
      throw err;
    }
  }

  calculateThreatScoreFromVT(result) {
    if (!result || result.positives === undefined) return 50;
    const ratio = result.positives / (result.total || 1);
    if (ratio > 0.5) return 90;
    if (ratio > 0.1) return 70;
    if (ratio > 0) return 50;
    return 30;
  }

  // ==================== Detection Integration ====================

  async checkIndicator(value) {
    const indicator = await this.getIndicatorByValue(value);
    if (!indicator) return null;

    return {
      matched: true,
      indicator,
      threat_score: indicator.threat_score,
      severity: indicator.severity,
      category: indicator.category,
      source: indicator.source,
      confidence: indicator.confidence,
    };
  }

  async enrichAlert(alert) {
    const indicators = [];

    // Extract indicators from alert
    if (alert.source_ip) {
      const ipResult = await this.checkIndicator(alert.source_ip);
      if (ipResult) indicators.push({ type: 'ip', value: alert.source_ip, ...ipResult });
    }

    if (alert.target_user && alert.target_user.includes('@')) {
      // Could check email reputation
    }

    // Check for URLs in description
    const urlMatches = (alert.description || '').match(/https?:\/\/[^\s]+/g);
    if (urlMatches) {
      for (const url of urlMatches) {
        const urlResult = await this.checkIndicator(url);
        if (urlResult) indicators.push({ type: 'url', value: url, ...urlResult });
      }
    }

    return {
      alert_id: alert.id,
      indicators,
      max_threat_score: Math.max(...indicators.map(i => i.threat_score || 0), 0),
      enriched: indicators.length > 0,
    };
  }

  // ==================== Bulk Operations ====================

  async bulkUpsertIndicators(indicators, source) {
    let newCount = 0;
    let updatedCount = 0;
    let errors = [];

    for (const ind of indicators) {
      try {
        const existing = await this.getIndicatorByValue(ind.value);
        if (existing) {
          await this.updateIndicator(existing.id, {
            ...ind,
            source: ind.source || source,
            last_seen: new Date().toISOString(),
          });
          updatedCount++;
        } else {
          await this.upsertIndicator({ ...ind, source: ind.source || source });
          newCount++;
        }
      } catch (err) {
        errors.push({ indicator: ind.value, error: err.message });
      }
    }

    return { newCount, updatedCount, errors };
  }

  // ==================== Cleanup ====================

  async cleanupStaleIndicators(daysOld = 90) {
    const cutoff = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000).toISOString();
    try {
      const result = await db.query(
        `DELETE FROM threat_indicators WHERE last_seen < $1 AND threat_score < 30 AND false_positive = FALSE`,
        [cutoff]
      );
      logger.info(`Cleaned up ${result.rowCount} stale indicators`);
      return result.rowCount;
    } catch (err) {
      logger.error('Failed to cleanup stale indicators:', err.message);
      return 0;
    }
  }
}

module.exports = new ThreatIntelService();