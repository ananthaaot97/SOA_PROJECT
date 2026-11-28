-- MarketGrid Admin Portal: Backward-Compatible Database Migration Script
-- Safe to run multiple times (idempotent). Preserves all existing records and passwords.

-- 1. Create dedicated database for marketgrid-admin (run connected to postgres DB):
-- CREATE DATABASE marketgrid_admin;

-- 2. marketgrid_user database:
ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(32) DEFAULT 'ACTIVE';
UPDATE users SET status = 'ACTIVE' WHERE status IS NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMP;

-- 3. marketgrid_vendor database:
-- Existing vendors default to APPROVED so live storefronts remain uninterrupted.
-- New vendors created via POST /vendors start in PENDING status.
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS status VARCHAR(32) DEFAULT 'APPROVED';
UPDATE vendors SET status = 'APPROVED' WHERE status IS NULL;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS created_at TIMESTAMP;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS rejection_reason VARCHAR(500);

-- 4. marketgrid_order database:
ALTER TABLE orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMP;
