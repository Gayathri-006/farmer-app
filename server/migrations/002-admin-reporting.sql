-- Existing member account IDs are preserved. Verify existing staff via enrollment at next login.
ALTER TABLE members ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS admin_farmer_created_idx ON farmers(created_at);
CREATE INDEX IF NOT EXISTS admin_land_created_idx ON lands(created_at);
CREATE INDEX IF NOT EXISTS admin_crop_created_idx ON crop_plans(created_at);
CREATE INDEX IF NOT EXISTS admin_production_date_idx ON production_records(kind,record_date);