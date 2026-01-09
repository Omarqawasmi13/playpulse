-- PlayPulse Authentication Schema
-- Run this in Supabase SQL Editor to add user authentication

-- ============================================
-- TABLE: users
-- Parent/user accounts for authentication
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login TIMESTAMPTZ
);

COMMENT ON TABLE users IS 'Parent/user accounts for login';

-- Index for email lookup
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ============================================
-- Update children table to link to users
-- ============================================
ALTER TABLE children ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE children ADD COLUMN IF NOT EXISTS name VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_children_user_id ON children(user_id);
