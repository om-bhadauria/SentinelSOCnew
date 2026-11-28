const threatIntelService = require('../services/threatIntelService');

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || DEFAULT_PAGE);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || DEFAULT_LIMIT));
  return { page, limit };
}

exports.getIndicators = async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query);
    const options = {
      page,
      limit,
      type: req.query.type,
      category: req.query.category,
      severity: req.query.severity,
      source: req.query.source,
      minConfidence: req.query.minConfidence ? parseInt(req.query.minConfidence) : undefined,
      maxConfidence: req.query.maxConfidence ? parseInt(req.query.maxConfidence) : undefined,
      minThreatScore: req.query.minThreatScore ? parseInt(req.query.minThreatScore) : undefined,
      maxThreatScore: req.query.maxThreatScore ? parseInt(req.query.maxThreatScore) : undefined,
      search: req.query.search,
      sortBy: req.query.sortBy,
      sortOrder: req.query.sortOrder,
      includeFalsePositives: req.query.includeFalsePositives === 'true',
    };

    const result = await threatIntelService.listIndicators(options);

    res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

exports.getIndicator = async (req, res, next) => {
  try {
    const { id } = req.params;
    const indicator = await threatIntelService.getIndicatorById(id);

    if (!indicator) {
      return res.status(404).json({ success: false, error: 'Indicator not found' });
    }

    // Get enrichment logs for this indicator
    const enrichmentLogs = await threatIntelService.getEnrichmentLogs(id, 20);

    res.json({
      success: true,
      data: {
        ...indicator,
        enrichment_logs: enrichmentLogs,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getIndicatorByValue = async (req, res, next) => {
  try {
    const { value } = req.params;
    const indicator = await threatIntelService.getIndicatorByValue(decodeURIComponent(value));

    if (!indicator) {
      return res.status(404).json({ success: false, error: 'Indicator not found' });
    }

    res.json({ success: true, data: indicator });
  } catch (err) {
    next(err);
  }
};

exports.createIndicator = async (req, res, next) => {
  try {
    const indicator = {
      ...req.body,
      source: req.body.source || 'manual',
    };

    const created = await threatIntelService.upsertIndicator(indicator);

    if (!created) {
      return res.status(400).json({ success: false, error: 'Failed to create indicator' });
    }

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
};

exports.updateIndicator = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const updated = await threatIntelService.updateIndicator(id, updates);

    if (!updated) {
      return res.status(404).json({ success: false, error: 'Indicator not found' });
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

exports.deleteIndicator = async (req, res, next) => {
  try {
    const { id } = req.params;
    await threatIntelService.deleteIndicator(id);
    res.json({ success: true, message: 'Indicator deleted' });
  } catch (err) {
    next(err);
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const stats = await threatIntelService.getStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
};

exports.getSources = async (req, res, next) => {
  try {
    const sources = await threatIntelService.getSources();
    res.json({ success: true, data: sources });
  } catch (err) {
    next(err);
  }
};

exports.getSource = async (req, res, next) => {
  try {
    const { name } = req.params;
    const source = await threatIntelService.getSourceByName(name);

    if (!source) {
      return res.status(404).json({ success: false, error: 'Source not found' });
    }

    // Get ingestion logs for this source
    const logs = await threatIntelService.getIngestionLogs(20);
    const sourceLogs = logs.filter(l => l.source_name === name);

    res.json({
      success: true,
      data: {
        ...source,
        recent_ingestion_logs: sourceLogs,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.createSource = async (req, res, next) => {
  try {
    const source = await threatIntelService.upsertSource(req.body);
    res.status(201).json({ success: true, data: source });
  } catch (err) {
    next(err);
  }
};

exports.updateSource = async (req, res, next) => {
  try {
    const { name } = req.params;
    const source = await threatIntelService.getSourceByName(name);

    if (!source) {
      return res.status(404).json({ success: false, error: 'Source not found' });
    }

    const updated = await threatIntelService.upsertSource({ ...source, ...req.body });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

exports.getIngestionLogs = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 200);
    const logs = await threatIntelService.getIngestionLogs(limit);
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
};

exports.getEnrichmentLogs = async (req, res, next) => {
  try {
    const { id } = req.params;
    const limit = Math.min(parseInt(req.query.limit) || 50, 200);
    const logs = await threatIntelService.getEnrichmentLogs(id, limit);
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
};

exports.enrichIndicator = async (req, res, next) => {
  try {
    const { id } = req.params;
    const indicator = await threatIntelService.getIndicatorById(id);

    if (!indicator) {
      return res.status(404).json({ success: false, error: 'Indicator not found' });
    }

    // Only support URL enrichment for now
    if (indicator.type !== 'url' && indicator.type !== 'domain' && indicator.type !== 'ipv4' && indicator.type !== 'ipv6') {
      return res.status(400).json({ success: false, error: 'Only URL, domain, and IP enrichment supported currently' });
    }

    const result = await threatIntelService.enrichWithVirusTotal(id, indicator.value, indicator.type);
    res.json({ success: true, data: { indicator, enrichment: result } });
  } catch (err) {
    next(err);
  }
};

exports.checkIndicator = async (req, res, next) => {
  try {
    const { value } = req.query;
    if (!value) {
      return res.status(400).json({ success: false, error: 'value parameter required' });
    }

    const result = await threatIntelService.checkIndicator(value);

    if (!result) {
      return res.json({ success: true, data: { matched: false } });
    }

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

exports.bulkUpsert = async (req, res, next) => {
  try {
    const { indicators, source } = req.body;

    if (!Array.isArray(indicators) || indicators.length === 0) {
      return res.status(400).json({ success: false, error: 'indicators array required' });
    }

    const result = await threatIntelService.bulkUpsertIndicators(indicators, source || 'bulk_import');
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

exports.enrichAlert = async (req, res, next) => {
  try {
    const { alert } = req.body;
    if (!alert) {
      return res.status(400).json({ success: false, error: 'alert object required' });
    }

    const result = await threatIntelService.enrichAlert(alert);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

exports.getIndicatorStats = async (req, res, next) => {
  try {
    const stats = await threatIntelService.getStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
};

exports.getSources = async (req, res, next) => {
  try {
    const sources = await threatIntelService.getSources();
    res.json({ success: true, data: sources });
  } catch (err) {
    next(err);
  }
};

exports.triggerFeedRefresh = async (req, res, next) => {
  try {
    const { source } = req.body;
    if (!source) {
      return res.status(400).json({ success: false, error: 'source parameter required' });
    }

    let result;
    if (source === 'openphish') {
      result = await threatIntelService.ingestOpenPhish();
    } else {
      return res.status(400).json({ success: false, error: `Unknown source: ${source}` });
    }

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

exports.triggerEnrichment = async (req, res, next) => {
  try {
    const { indicator_id, provider } = req.body;
    if (!indicator_id || !provider) {
      return res.status(400).json({ success: false, error: 'indicator_id and provider required' });
    }

    if (provider !== 'virustotal') {
      return res.status(400).json({ success: false, error: 'Only VirusTotal provider supported currently' });
    }

    const indicator = await threatIntelService.getIndicatorById(indicator_id);
    if (!indicator) {
      return res.status(404).json({ success: false, error: 'Indicator not found' });
    }

    const result = await threatIntelService.enrichWithVirusTotal(indicator_id, indicator.value, indicator.type);
    res.json({ success: true, data: { indicator, enrichment: result } });
  } catch (err) {
    next(err);
  }
};

exports.cleanupStale = async (req, res, next) => {
  try {
    const daysOld = parseInt(req.query.days) || 90;
    const count = await threatIntelService.cleanupStaleIndicators(daysOld);
    res.json({ success: true, data: { removed: count } });
  } catch (err) {
    next(err);
  }
};