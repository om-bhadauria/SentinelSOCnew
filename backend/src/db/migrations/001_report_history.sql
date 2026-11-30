-- Report History Table Migration
-- Additive migration for persistent report history with organization isolation
--
-- This migration uses gen_random_uuid() which is a built-in PostgreSQL function
-- available since PostgreSQL 13. No pgcrypto extension is required for this function.
--
-- Minimum supported PostgreSQL version: 15 (supported as of November 2026).
-- PostgreSQL 13 and 14 are no longer supported upstream.
-- Recommended: PostgreSQL 16+ when available.
-- Neon PostgreSQL: gen_random_uuid() is available by default in PostgreSQL 13+.
-- This migration is NOT executed automatically. Run manually after provisioning the database.

CREATE TABLE IF NOT EXISTS report_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id VARCHAR(100) NOT NULL,
    user_id VARCHAR(100) NOT NULL,
    report_type VARCHAR(50) NOT NULL,
    date_range VARCHAR(50) NOT NULL,
    filters JSONB DEFAULT '{}',
    sections JSONB DEFAULT '[]',
    format VARCHAR(20) NOT NULL DEFAULT 'json',
    status VARCHAR(20) NOT NULL DEFAULT 'completed',
    report_data JSONB,
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    downloaded_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for organization isolation and query performance
CREATE INDEX IF NOT EXISTS idx_report_history_org_id ON report_history(organization_id);
CREATE INDEX IF NOT EXISTS idx_report_history_user_id ON report_history(user_id);
CREATE INDEX IF NOT EXISTS idx_report_history_created_at ON report_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_report_history_report_type ON report_history(report_type);
CREATE INDEX IF NOT EXISTS idx_report_history_org_user_created ON report_history(organization_id, user_id, created_at DESC);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_report_history_modtime ON report_history;
CREATE TRIGGER update_report_history_modtime
    BEFORE UPDATE ON report_history
    FOR EACH ROW
    EXECUTE PROCEDURE update_modified_column();

-- Comments
COMMENT ON TABLE report_history IS 'Persistent report generation history with organization isolation';
COMMENT ON COLUMN report_history.report_data IS 'Generated report content (JSON) or reference';
COMMENT ON COLUMN report_history.filters IS 'Report filters applied (severity, status, category, etc.)';
COMMENT ON COLUMN report_history.sections IS 'Selected report sections';