-- Database Schema Init for SentinelSOC

-- UUIDs are generated application-side via crypto.randomUUID() (Node.js built-in).
-- No database-side UUID generation extension is required.

CREATE TABLE IF NOT EXISTS scan_jobs (
    id UUID PRIMARY KEY,
    url VARCHAR(2048) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    verdict VARCHAR(50),
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS alerts (
    id UUID PRIMARY KEY,
    type VARCHAR(100) NOT NULL,
    severity VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    source_ip VARCHAR(100),
    target_user VARCHAR(100),
    system VARCHAR(100),
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    rule_id VARCHAR(100),
    rule_weight DECIMAL(5,2),
    matched_events JSONB,
    threat_intel_matches JSONB
);

-- Threat Intelligence Tables
CREATE TABLE IF NOT EXISTS threat_indicators (
    id UUID PRIMARY KEY,
    value VARCHAR(1024) NOT NULL,
    type VARCHAR(50) NOT NULL, -- 'ipv4', 'ipv6', 'domain', 'url', 'hash_md5', 'hash_sha1', 'hash_sha256', 'phishing', 'malware', 'infrastructure'
    category VARCHAR(50), -- 'phishing', 'malware', 'botnet', 'c2', 'exploit', 'suspicious'
    severity VARCHAR(20) NOT NULL DEFAULT 'unknown', -- 'critical', 'high', 'medium', 'low', 'unknown'
    confidence INTEGER NOT NULL DEFAULT 0, -- 0-100
    source VARCHAR(100) NOT NULL, -- 'openphish', 'virustotal', 'urlhaus', 'manual', 'internal'
    first_seen TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_enriched TIMESTAMP WITH TIME ZONE,
    expiry TIMESTAMP WITH TIME ZONE,
    tags TEXT[],
    raw_data JSONB, -- Original provider response
    reputation_score INTEGER DEFAULT 0, -- -100 to 100
    threat_score INTEGER DEFAULT 0, -- 0-100 composite score
    false_positive BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_threat_indicators_value ON threat_indicators(value);
CREATE INDEX IF NOT EXISTS idx_threat_indicators_type ON threat_indicators(type);
CREATE INDEX IF NOT EXISTS idx_threat_indicators_severity ON threat_indicators(severity);
CREATE INDEX IF NOT EXISTS idx_threat_indicators_source ON threat_indicators(source);
CREATE INDEX IF NOT EXISTS idx_threat_indicators_last_seen ON threat_indicators(last_seen);
CREATE INDEX IF NOT EXISTS idx_threat_indicators_threat_score ON threat_indicators(threat_score);
CREATE INDEX IF NOT EXISTS idx_threat_indicators_false_positive ON threat_indicators(false_positive);

CREATE TABLE IF NOT EXISTS threat_intel_sources (
    id UUID PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    display_name VARCHAR(200),
    type VARCHAR(50), -- 'feed', 'api', 'manual'
    url VARCHAR(500),
    api_key_ref VARCHAR(100), -- Reference to config/env var name
    enabled BOOLEAN DEFAULT TRUE,
    status VARCHAR(20) DEFAULT 'unknown', -- 'active', 'degraded', 'error', 'unknown'
    last_successful_update TIMESTAMP WITH TIME ZONE,
    last_error TEXT,
    last_error_at TIMESTAMP WITH TIME ZONE,
    indicator_count INTEGER DEFAULT 0,
    last_indicator_count INTEGER DEFAULT 0,
    config JSONB, -- Source-specific configuration
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS threat_intel_ingestion_log (
    id UUID PRIMARY KEY,
    source_id UUID REFERENCES threat_intel_sources(id),
    source_name VARCHAR(100),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20), -- 'success', 'partial', 'failed'
    indicators_processed INTEGER DEFAULT 0,
    indicators_new INTEGER DEFAULT 0,
    indicators_updated INTEGER DEFAULT 0,
    indicators_skipped INTEGER DEFAULT 0,
    errors JSONB,
    error_message TEXT,
    duration_ms INTEGER
);

CREATE TABLE IF NOT EXISTS threat_intel_enrichment_log (
    id UUID PRIMARY KEY,
    indicator_id UUID REFERENCES threat_indicators(id),
    indicator_value VARCHAR(1024),
    provider VARCHAR(50), -- 'virustotal', 'abuseipdb', 'urlhaus', etc.
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20), -- 'success', 'failed', 'rate_limited', 'not_found'
    result JSONB,
    error_message TEXT,
    duration_ms INTEGER
);

-- Trigger to update 'updated_at' on scan_jobs
CREATE OR REPLACE FUNCTION update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_scan_jobs_modtime ON scan_jobs;
CREATE TRIGGER update_scan_jobs_modtime
BEFORE UPDATE ON scan_jobs
FOR EACH ROW
EXECUTE PROCEDURE update_modified_column();

DROP TRIGGER IF EXISTS update_threat_indicators_modtime ON threat_indicators;
CREATE TRIGGER update_threat_indicators_modtime
BEFORE UPDATE ON threat_indicators
FOR EACH ROW
EXECUTE PROCEDURE update_modified_column();

DROP TRIGGER IF EXISTS update_threat_intel_sources_modtime ON threat_intel_sources;
CREATE TRIGGER update_threat_intel_sources_modtime
BEFORE UPDATE ON threat_intel_sources
FOR EACH ROW
EXECUTE PROCEDURE update_modified_column();

-- ============================================================
-- Phase 12: Investigation & Response Tables
-- ============================================================

-- Evidence table for incident investigations
CREATE TABLE IF NOT EXISTS incident_evidence (
    id UUID PRIMARY KEY,
    incident_id VARCHAR(100) NOT NULL,
    evidence_type VARCHAR(50) NOT NULL,
    evidence_value TEXT NOT NULL,
    source VARCHAR(100),
    description TEXT,
    metadata JSONB,
    added_by VARCHAR(100) NOT NULL,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_incident_evidence_incident_id ON incident_evidence(incident_id);
CREATE INDEX IF NOT EXISTS idx_incident_evidence_type ON incident_evidence(evidence_type);
CREATE INDEX IF NOT EXISTS idx_incident_evidence_added_at ON incident_evidence(added_at);

DROP TRIGGER IF EXISTS update_incident_evidence_modtime ON incident_evidence;
CREATE TRIGGER update_incident_evidence_modtime
BEFORE UPDATE ON incident_evidence
FOR EACH ROW
EXECUTE PROCEDURE update_modified_column();

-- Playbook definitions table
CREATE TABLE IF NOT EXISTS response_playbooks (
    id UUID PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    trigger_conditions JSONB,
    applicable_alert_types TEXT[],
    applicable_severities TEXT[],
    required_permissions TEXT[],
    steps JSONB NOT NULL,
    risk_level VARCHAR(20) DEFAULT 'medium',
    execution_mode VARCHAR(20) DEFAULT 'manual',
    is_active BOOLEAN DEFAULT TRUE,
    created_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_response_playbooks_category ON response_playbooks(category);
CREATE INDEX IF NOT EXISTS idx_response_playbooks_active ON response_playbooks(is_active);

DROP TRIGGER IF EXISTS update_response_playbooks_modtime ON response_playbooks;
CREATE TRIGGER update_response_playbooks_modtime
BEFORE UPDATE ON response_playbooks
FOR EACH ROW
EXECUTE PROCEDURE update_modified_column();

-- Playbook execution history
CREATE TABLE IF NOT EXISTS playbook_executions (
    id UUID PRIMARY KEY,
    playbook_id UUID REFERENCES response_playbooks(id),
    incident_id VARCHAR(100) NOT NULL,
    executed_by VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    current_step INTEGER DEFAULT 0,
    step_results JSONB,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    is_dry_run BOOLEAN DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_playbook_executions_incident_id ON playbook_executions(incident_id);
CREATE INDEX IF NOT EXISTS idx_playbook_executions_playbook_id ON playbook_executions(playbook_id);
CREATE INDEX IF NOT EXISTS idx_playbook_executions_status ON playbook_executions(status);

-- Response simulation/approval requests
CREATE TABLE IF NOT EXISTS response_requests (
    id UUID PRIMARY KEY,
    incident_id VARCHAR(100) NOT NULL,
    playbook_execution_id UUID REFERENCES playbook_executions(id),
    requested_by VARCHAR(100) NOT NULL,
    action_type VARCHAR(50) NOT NULL,
    target_identifier VARCHAR(500),
    target_type VARCHAR(50),
    reason TEXT NOT NULL,
    parameters JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    reviewed_by VARCHAR(100),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    review_notes TEXT,
    executed_at TIMESTAMP WITH TIME ZONE,
    execution_result JSONB,
    is_dry_run BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_response_requests_incident_id ON response_requests(incident_id);
CREATE INDEX IF NOT EXISTS idx_response_requests_status ON response_requests(status);
CREATE INDEX IF NOT EXISTS idx_response_requests_requested_by ON response_requests(requested_by);

DROP TRIGGER IF EXISTS update_response_requests_modtime ON response_requests;
CREATE TRIGGER update_response_requests_modtime
BEFORE UPDATE ON response_requests
FOR EACH ROW
EXECUTE PROCEDURE update_modified_column();

-- Investigation audit events
CREATE TABLE IF NOT EXISTS investigation_audit_events (
    id UUID PRIMARY KEY,
    incident_id VARCHAR(100) NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    actor VARCHAR(100) NOT NULL,
    actor_role VARCHAR(50),
    description TEXT,
    details JSONB,
    previous_state JSONB,
    new_state JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_investigation_audit_incident_id ON investigation_audit_events(incident_id);
CREATE INDEX IF NOT EXISTS idx_investigation_audit_event_type ON investigation_audit_events(event_type);
CREATE INDEX IF NOT EXISTS idx_investigation_audit_created_at ON investigation_audit_events(created_at);

-- ============================================================
-- Phase 13: Device & Scan Management Tables
-- ============================================================

-- Device registry table
CREATE TABLE IF NOT EXISTS devices (
    id UUID PRIMARY KEY,
    device_id VARCHAR(255) NOT NULL UNIQUE,
    user_id VARCHAR(255),
    organization_id VARCHAR(100),
    device_name VARCHAR(255),
    device_type VARCHAR(50), -- 'windows', 'linux', 'macos', 'server', 'workstation', 'vm', 'cloud', 'unknown'
    os VARCHAR(100),
    os_version VARCHAR(50),
    agent_version VARCHAR(50),
    ip_addresses TEXT[], -- Array of IPs
    last_ip VARCHAR(100),
    timezone VARCHAR(50),
    user_agents TEXT[], -- Array of user agents
    labels TEXT[], -- Custom labels/tags
    metadata JSONB, -- Flexible additional data
    status VARCHAR(20) NOT NULL DEFAULT 'unknown', -- 'online', 'offline', 'degraded', 'unknown', 'inactive'
    health_status VARCHAR(20) NOT NULL DEFAULT 'unknown', -- 'healthy', 'warning', 'critical', 'unknown'
    risk_score DECIMAL(3,2) NOT NULL DEFAULT 0.00, -- 0.00 to 1.00
    risk_factors JSONB, -- Risk calculation details
    last_seen TIMESTAMP WITH TIME ZONE,
    last_heartbeat TIMESTAMP WITH TIME ZONE,
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deactivated_at TIMESTAMP WITH TIME ZONE,
    deactivated_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_devices_device_id ON devices(device_id);
CREATE INDEX IF NOT EXISTS idx_devices_user_id ON devices(user_id);
CREATE INDEX IF NOT EXISTS idx_devices_organization_id ON devices(organization_id);
CREATE INDEX IF NOT EXISTS idx_devices_status ON devices(status);
CREATE INDEX IF NOT EXISTS idx_devices_health_status ON devices(health_status);
CREATE INDEX IF NOT EXISTS idx_devices_risk_score ON devices(risk_score);
CREATE INDEX IF NOT EXISTS idx_devices_last_seen ON devices(last_seen);
CREATE INDEX IF NOT EXISTS idx_devices_last_heartbeat ON devices(last_heartbeat);

DROP TRIGGER IF EXISTS update_devices_modtime ON devices;
CREATE TRIGGER update_devices_modtime
BEFORE UPDATE ON devices
FOR EACH ROW
EXECUTE PROCEDURE update_modified_column();

-- Device heartbeat history
CREATE TABLE IF NOT EXISTS device_heartbeats (
    id UUID PRIMARY KEY,
    device_id VARCHAR(255) NOT NULL,
    ip_address VARCHAR(100),
    metadata JSONB,
    received_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_device_heartbeats_device_id ON device_heartbeats(device_id);
CREATE INDEX IF NOT EXISTS idx_device_heartbeats_received_at ON device_heartbeats(received_at);

-- Scan findings table
CREATE TABLE IF NOT EXISTS scan_findings (
    id UUID PRIMARY KEY,
    scan_job_id UUID NOT NULL REFERENCES scan_jobs(id) ON DELETE CASCADE,
    finding_type VARCHAR(50) NOT NULL, -- 'vulnerability', 'malware', 'suspicious_file', 'configuration_issue', 'threat_intel_match', 'anomaly'
    title VARCHAR(255) NOT NULL,
    description TEXT,
    severity VARCHAR(20) NOT NULL DEFAULT 'low', -- 'critical', 'high', 'medium', 'low', 'info'
    confidence INTEGER NOT NULL DEFAULT 50, -- 0-100
    target_value VARCHAR(1024), -- File path, URL, IP, registry key, etc.
    target_type VARCHAR(50), -- 'file', 'url', 'ip', 'domain', 'registry', 'process', 'network'
    detection_source VARCHAR(100), -- 'local_scanner', 'virustotal', 'clamav', 'yara', 'threat_intel', 'heuristic'
    evidence JSONB, -- Supporting evidence (hashes, signatures, etc.)
    remediation TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'new', -- 'new', 'open', 'under_review', 'resolved', 'accepted_risk', 'false_positive'
    first_seen TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolved_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_scan_findings_scan_job_id ON scan_findings(scan_job_id);
CREATE INDEX IF NOT EXISTS idx_scan_findings_severity ON scan_findings(severity);
CREATE INDEX IF NOT EXISTS idx_scan_findings_status ON scan_findings(status);
CREATE INDEX IF NOT EXISTS idx_scan_findings_finding_type ON scan_findings(finding_type);
CREATE INDEX IF NOT EXISTS idx_scan_findings_target_type ON scan_findings(target_type);
CREATE INDEX IF NOT EXISTS idx_scan_findings_first_seen ON scan_findings(first_seen);

DROP TRIGGER IF EXISTS update_scan_findings_modtime ON scan_findings;
CREATE TRIGGER update_scan_findings_modtime
BEFORE UPDATE ON scan_findings
FOR EACH ROW
EXECUTE PROCEDURE update_modified_column();

-- Scan schedules table
CREATE TABLE IF NOT EXISTS scan_schedules (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    scan_type VARCHAR(50) NOT NULL, -- 'url', 'file_hash', 'domain', 'ip', 'endpoint'
    target_config JSONB NOT NULL, -- Scan target configuration
    schedule_cron VARCHAR(100), -- Cron expression for recurring scans
    timezone VARCHAR(50) DEFAULT 'UTC',
    enabled BOOLEAN DEFAULT TRUE,
    priority VARCHAR(20) DEFAULT 'normal', -- 'low', 'normal', 'high'
    created_by VARCHAR(100) NOT NULL,
    organization_id VARCHAR(100),
    last_run TIMESTAMP WITH TIME ZONE,
    next_run TIMESTAMP WITH TIME ZONE,
    run_count INTEGER DEFAULT 0,
    failure_count INTEGER DEFAULT 0,
    last_error TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_scan_schedules_enabled ON scan_schedules(enabled);
CREATE INDEX IF NOT EXISTS idx_scan_schedules_next_run ON scan_schedules(next_run);
CREATE INDEX IF NOT EXISTS idx_scan_schedules_created_by ON scan_schedules(created_by);

DROP TRIGGER IF EXISTS update_scan_schedules_modtime ON scan_schedules;
CREATE TRIGGER update_scan_schedules_modtime
BEFORE UPDATE ON scan_schedules
FOR EACH ROW
EXECUTE PROCEDURE update_modified_column();

-- Scan execution history
CREATE TABLE IF NOT EXISTS scan_executions (
    id UUID PRIMARY KEY,
    scan_job_id UUID REFERENCES scan_jobs(id),
    schedule_id UUID REFERENCES scan_schedules(id),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20) NOT NULL DEFAULT 'running', -- 'running', 'completed', 'failed', 'cancelled'
    trigger_type VARCHAR(20) NOT NULL DEFAULT 'manual', -- 'manual', 'scheduled', 'api'
    triggered_by VARCHAR(100),
    error_message TEXT,
    findings_count INTEGER DEFAULT 0,
    duration_ms INTEGER
);

CREATE INDEX IF NOT EXISTS idx_scan_executions_scan_job_id ON scan_executions(scan_job_id);
CREATE INDEX IF NOT EXISTS idx_scan_executions_schedule_id ON scan_executions(schedule_id);
CREATE INDEX IF NOT EXISTS idx_scan_executions_status ON scan_executions(status);
CREATE INDEX IF NOT EXISTS idx_scan_executions_started_at ON scan_executions(started_at);

-- Device-Scan linkage
CREATE TABLE IF NOT EXISTS device_scans (
    id UUID PRIMARY KEY,
    device_id VARCHAR(255) NOT NULL,
    scan_job_id UUID NOT NULL REFERENCES scan_jobs(id) ON DELETE CASCADE,
    scan_type VARCHAR(50) NOT NULL,
    initiated_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_device_scans_device_id ON device_scans(device_id);
CREATE INDEX IF NOT EXISTS idx_device_scans_scan_job_id ON device_scans(scan_job_id);
