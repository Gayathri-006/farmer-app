-- Additive: existing production, protection, soil, water and other tables are untouched.
CREATE TABLE IF NOT EXISTS ai_reports (
  id BIGSERIAL PRIMARY KEY,
  owner_farmer_id TEXT REFERENCES farmers(farmer_id) ON DELETE CASCADE,
  owner_member_id INTEGER REFERENCES members(id) ON DELETE CASCADE,
  scope_farmer_id TEXT REFERENCES farmers(farmer_id) ON DELETE CASCADE,
  land_id INTEGER REFERENCES lands(id) ON DELETE SET NULL,
  crop_id INTEGER REFERENCES crop_plans(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  period_start DATE,
  period_end DATE,
  model TEXT NOT NULL,
  source_snapshot JSONB NOT NULL,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((owner_farmer_id IS NOT NULL) <> (owner_member_id IS NOT NULL)),
  CHECK (owner_farmer_id IS NULL OR (scope_farmer_id IS NOT NULL AND scope_farmer_id=owner_farmer_id)),
  CHECK (period_start IS NULL OR period_end IS NULL OR period_start<=period_end)
);
CREATE INDEX IF NOT EXISTS ai_reports_farmer_idx ON ai_reports(owner_farmer_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ai_reports_admin_idx ON ai_reports(owner_member_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ai_reports_scope_idx ON ai_reports(scope_farmer_id,land_id,crop_id);
