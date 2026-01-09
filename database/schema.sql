-- PlayPulse Database Schema for Supabase (PostgreSQL)
-- Run this in Supabase SQL Editor

-- ============================================
-- EXTENSIONS
-- ============================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TABLE: children
-- Anonymous child identifiers
-- ============================================
CREATE TABLE IF NOT EXISTS children (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE children IS 'Anonymous child identifiers - no PII stored';

-- ============================================
-- TABLE: sessions
-- Game sessions for each child
-- ============================================
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    game_id VARCHAR(50) NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::jsonb,
    
    CONSTRAINT valid_game_id CHECK (game_id IN ('shape_matcher', 'memory_cards', 'color_sort'))
);

COMMENT ON TABLE sessions IS 'Game play sessions linking children to games';

-- Index for querying sessions by child
CREATE INDEX idx_sessions_child_id ON sessions(child_id);
CREATE INDEX idx_sessions_started_at ON sessions(started_at);

-- ============================================
-- TABLE: events
-- Gameplay events captured during sessions
-- ============================================
CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    game_id VARCHAR(50) NOT NULL,
    trial_id VARCHAR(50),
    event_type VARCHAR(50) NOT NULL,
    ts TIMESTAMPTZ NOT NULL,
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE events IS 'Individual gameplay events for behavioral analysis';

-- Indexes for efficient querying
CREATE INDEX idx_events_session_id ON events(session_id);
CREATE INDEX idx_events_child_id ON events(child_id);
CREATE INDEX idx_events_ts ON events(ts);
CREATE INDEX idx_events_event_type ON events(event_type);
CREATE INDEX idx_events_session_type ON events(session_id, event_type);

-- ============================================
-- TABLE: analyses
-- Computed stress analyses for sessions
-- ============================================
CREATE TABLE IF NOT EXISTS analyses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    features JSONB NOT NULL DEFAULT '{}'::jsonb,
    stress_score INTEGER NOT NULL CHECK (stress_score >= 0 AND stress_score <= 100),
    stress_level VARCHAR(20) NOT NULL CHECK (stress_level IN ('Low', 'Medium', 'High')),
    confidence FLOAT NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    explanations JSONB NOT NULL DEFAULT '[]'::jsonb
);

COMMENT ON TABLE analyses IS 'Stress analysis results computed from session events';

-- Indexes for analysis queries
CREATE INDEX idx_analyses_session_id ON analyses(session_id);
CREATE INDEX idx_analyses_child_id ON analyses(child_id);
CREATE INDEX idx_analyses_computed_at ON analyses(computed_at);

-- ============================================
-- TABLE: parent_reports
-- Generated reports for parents (optional)
-- ============================================
CREATE TABLE IF NOT EXISTS parent_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    session_id UUID REFERENCES sessions(id) ON DELETE SET NULL,
    analysis_id UUID REFERENCES analyses(id) ON DELETE SET NULL,
    report_text TEXT NOT NULL,
    report_data JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE parent_reports IS 'Human-readable reports generated for parents';

-- Index for report queries
CREATE INDEX idx_parent_reports_child_id ON parent_reports(child_id);
CREATE INDEX idx_parent_reports_session_id ON parent_reports(session_id);
CREATE INDEX idx_parent_reports_created_at ON parent_reports(created_at);

-- ============================================
-- VIEWS (Optional - for convenience)
-- ============================================

-- View: Latest analysis per child
CREATE OR REPLACE VIEW latest_child_analyses AS
SELECT DISTINCT ON (child_id)
    a.*,
    s.game_id,
    s.started_at as session_started_at
FROM analyses a
JOIN sessions s ON a.session_id = s.id
ORDER BY child_id, computed_at DESC;

-- View: Session summary with event counts
CREATE OR REPLACE VIEW session_summaries AS
SELECT 
    s.id as session_id,
    s.child_id,
    s.game_id,
    s.started_at,
    s.ended_at,
    COUNT(e.id) as event_count,
    COUNT(DISTINCT e.trial_id) as trial_count,
    MIN(e.ts) as first_event_at,
    MAX(e.ts) as last_event_at
FROM sessions s
LEFT JOIN events e ON s.id = e.session_id
GROUP BY s.id, s.child_id, s.game_id, s.started_at, s.ended_at;

-- ============================================
-- SAMPLE DATA (for testing - optional)
-- ============================================
-- Uncomment to insert sample data:

-- INSERT INTO children (id) VALUES 
--     ('550e8400-e29b-41d4-a716-446655440000');

-- INSERT INTO sessions (id, child_id, game_id) VALUES 
--     ('7c9e6679-7425-40de-944b-e07fc1f90ae7', '550e8400-e29b-41d4-a716-446655440000', 'shape_matcher');
