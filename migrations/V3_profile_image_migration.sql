-- MarketGrid Buyer & Vendor Profile Management Migration
-- Backward-compatible: preserves all existing users, vendors, passwords, and IDs.

-- 1. marketgrid_user database:
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_image_url TEXT;

-- 2. marketgrid_vendor database:
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS profile_image_url TEXT;
