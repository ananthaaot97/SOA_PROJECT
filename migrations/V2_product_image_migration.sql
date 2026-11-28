-- Add optional product picture support (URL or data URL)
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT;
