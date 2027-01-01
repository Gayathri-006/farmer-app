-- Run automatically on server start (safe to run many times).

CREATE TABLE IF NOT EXISTS members (
  id             SERIAL PRIMARY KEY,
  full_name      TEXT        NOT NULL,
  email          TEXT        NOT NULL UNIQUE,
  password_hash  TEXT        NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per counter. Used to generate gap-free sequential Farmer IDs.
CREATE TABLE IF NOT EXISTS counters (
  name   TEXT PRIMARY KEY,
  value  BIGINT NOT NULL
);
INSERT INTO counters (name, value) VALUES ('farmer', 0) ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS farmers (
  id            SERIAL PRIMARY KEY,
  farmer_id     TEXT          NOT NULL UNIQUE,          -- e.g. FRM-000001
  full_name     TEXT          NOT NULL,
  mobile        TEXT          NOT NULL,
  email         TEXT          NOT NULL,
  date_of_birth DATE          NOT NULL,
  gender        TEXT          NOT NULL,
  country       TEXT          NOT NULL,
  state         TEXT          NOT NULL,
  district      TEXT          NOT NULL,
  city          TEXT          NOT NULL,
  taluk         TEXT          NOT NULL,
  village       TEXT          NOT NULL,
  address       TEXT          NOT NULL,
  land_holding  NUMERIC(10,2) NOT NULL CHECK (land_holding >= 0),  -- acres
  primary_crop  TEXT          NOT NULL,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS farmers_state_idx    ON farmers (state);
CREATE INDEX IF NOT EXISTS farmers_district_idx ON farmers (district);
CREATE INDEX IF NOT EXISTS farmers_crop_idx     ON farmers (primary_crop);

/* ───────────── Land & crop details (added in update 2) ───────────── */

CREATE TABLE IF NOT EXISTS lands (
  id                 SERIAL PRIMARY KEY,
  farmer_id          TEXT          NOT NULL REFERENCES farmers (farmer_id) ON DELETE CASCADE,
  land_name          TEXT          NOT NULL,
  ownership          TEXT          NOT NULL CHECK (ownership IN ('Owned', 'Leased')),
  survey_number      TEXT          NOT NULL,
  sub_division       TEXT,
  total_area         NUMERIC(12,2) NOT NULL CHECK (total_area > 0),
  cultivable_area    NUMERIC(12,2) NOT NULL CHECK (cultivable_area >= 0),
  area_unit          TEXT          NOT NULL CHECK (area_unit IN ('Acres', 'Hectares', 'Guntha', 'Cents')),
  land_type          TEXT          NOT NULL,
  soil_type          TEXT,
  irrigation_source  TEXT          NOT NULL,
  water_availability TEXT,
  has_electricity    BOOLEAN       NOT NULL DEFAULT false,
  state              TEXT          NOT NULL,
  district           TEXT          NOT NULL,
  taluk              TEXT          NOT NULL,
  village            TEXT          NOT NULL,
  pincode            TEXT,
  latitude           NUMERIC(9,6),
  longitude          NUMERIC(9,6),
  -- Owned land
  ownership_type     TEXT,
  document_type      TEXT,
  document_number    TEXT,
  -- Leased land
  owner_name         TEXT,
  owner_mobile       TEXT,
  lease_type         TEXT,
  lease_start        DATE,
  lease_end          DATE,
  lease_amount       NUMERIC(12,2),                      -- rent per year
  notes              TEXT,
  created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lands_farmer_idx ON lands (farmer_id);

-- One row per crop grown on a land in a season (the "major crop")
CREATE TABLE IF NOT EXISTS crop_plans (
  id                    SERIAL PRIMARY KEY,
  land_id               INTEGER       NOT NULL REFERENCES lands (id) ON DELETE CASCADE,
  season                TEXT          NOT NULL,
  crop_year             INTEGER       NOT NULL,
  crop_category         TEXT,
  major_crop            TEXT          NOT NULL,
  variety               TEXT,
  area_under_crop       NUMERIC(12,2) NOT NULL CHECK (area_under_crop > 0),
  sowing_date           DATE,
  expected_harvest_date DATE,
  expected_yield        NUMERIC(12,2),
  yield_unit            TEXT          NOT NULL DEFAULT 'Quintal',
  farming_method        TEXT          NOT NULL,
  seed_source           TEXT,
  irrigation_method     TEXT,
  crop_status           TEXT          NOT NULL DEFAULT 'Planned',
  notes                 TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crop_plans_land_idx ON crop_plans (land_id);

-- Intercrops / sub crops that go with a major crop
CREATE TABLE IF NOT EXISTS sub_crops (
  id            SERIAL PRIMARY KEY,
  crop_plan_id  INTEGER       NOT NULL REFERENCES crop_plans (id) ON DELETE CASCADE,
  crop_name     TEXT          NOT NULL,
  crop_type     TEXT,
  variety       TEXT,
  area          NUMERIC(12,2),
  notes         TEXT
);
CREATE INDEX IF NOT EXISTS sub_crops_plan_idx ON sub_crops (crop_plan_id);

/* ───────────── Photos (update 3): farmer profile photo and land photo ───────────── */
ALTER TABLE farmers ADD COLUMN IF NOT EXISTS photo_path TEXT;
ALTER TABLE lands   ADD COLUMN IF NOT EXISTS photo_path TEXT;
/* Stage 3: soil records. Ownership is inherited from lands.farmer_id. */
CREATE TABLE IF NOT EXISTS soil_profiles (
  land_id INTEGER PRIMARY KEY REFERENCES lands(id) ON DELETE CASCADE,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS soil_tests (
  id SERIAL PRIMARY KEY,
  land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  test_date DATE NOT NULL,
  laboratory TEXT NOT NULL,
  reference_number TEXT,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, land_id)
);
CREATE INDEX IF NOT EXISTS soil_tests_land_date_idx ON soil_tests(land_id, test_date DESC, id DESC);
CREATE TABLE IF NOT EXISTS soil_parameters (
  test_id INTEGER NOT NULL REFERENCES soil_tests(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  value DOUBLE PRECISION NOT NULL CHECK (value >= 0),
  unit TEXT NOT NULL,
  method TEXT,
  reference_low DOUBLE PRECISION CHECK (reference_low >= 0),
  reference_high DOUBLE PRECISION CHECK (reference_high >= 0),
  reference_source TEXT,
  PRIMARY KEY (test_id, name),
  CHECK (reference_low IS NULL OR reference_high IS NULL OR reference_low <= reference_high)
);
-- Private binary files; never exposed by the existing public photo middleware.
CREATE TABLE IF NOT EXISTS soil_documents (
  id SERIAL PRIMARY KEY,
  land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  test_id INTEGER,
  kind TEXT NOT NULL CHECK (kind IN ('Lab report','Certificate','Soil document','Soil photo')),
  name TEXT NOT NULL,
  mime TEXT NOT NULL CHECK (mime IN ('application/pdf','image/jpeg','image/png','image/webp')),
  content BYTEA NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 4194304),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (test_id, land_id) REFERENCES soil_tests(id, land_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS soil_documents_land_idx ON soil_documents(land_id);

/* Water Management: ownership is derived from the existing land and farmer. */
CREATE UNIQUE INDEX IF NOT EXISTS crop_plans_id_land_idx ON crop_plans(id, land_id);
CREATE TABLE IF NOT EXISTS water_sources (
  id SERIAL PRIMARY KEY,
  land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('Open well','Borewell','Farm pond','River','Canal','Reservoir','Rainwater harvesting','Other')),
  availability TEXT NOT NULL CHECK (availability IN ('Available','Limited','Dry','Unavailable','Unknown')),
  capacity_litres NUMERIC(16,3) CHECK (capacity_litres >= 0),
  depth_metres NUMERIC(10,3) CHECK (depth_metres >= 0),
  quality TEXT,
  seasonal_availability TEXT,
  notes TEXT,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(id, land_id)
);
CREATE INDEX IF NOT EXISTS water_sources_land_idx ON water_sources(land_id);
CREATE TABLE IF NOT EXISTS water_source_photos (
  id SERIAL PRIMARY KEY,
  source_id INTEGER NOT NULL REFERENCES water_sources(id) ON DELETE CASCADE,
  mime TEXT NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
  content BYTEA NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 3145728),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS water_source_photos_source_idx ON water_source_photos(source_id);
CREATE TABLE IF NOT EXISTS irrigation_records (
  id SERIAL PRIMARY KEY,
  land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  crop_id INTEGER REFERENCES crop_plans(id) ON DELETE SET NULL,
  crop_name TEXT,
  source_id INTEGER NOT NULL,
  irrigation_date DATE NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('Drip','Sprinkler','Flood','Furrow','Manual','Other')),
  quantity_litres NUMERIC(16,3) NOT NULL CHECK (quantity_litres > 0),
  duration_minutes NUMERIC(12,2) NOT NULL CHECK (duration_minutes > 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (source_id, land_id) REFERENCES water_sources(id,land_id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (crop_id, land_id) REFERENCES crop_plans(id,land_id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX IF NOT EXISTS irrigation_records_land_date_idx ON irrigation_records(land_id,irrigation_date DESC);
CREATE INDEX IF NOT EXISTS irrigation_records_source_idx ON irrigation_records(source_id);
CREATE INDEX IF NOT EXISTS irrigation_records_crop_idx ON irrigation_records(crop_id);
CREATE TABLE IF NOT EXISTS irrigation_schedules (
  id SERIAL PRIMARY KEY,
  land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  crop_id INTEGER REFERENCES crop_plans(id) ON DELETE SET NULL,
  crop_name TEXT,
  source_id INTEGER NOT NULL,
  planned_date DATE NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('Drip','Sprinkler','Flood','Furrow','Manual','Other')),
  planned_litres NUMERIC(16,3) NOT NULL CHECK (planned_litres > 0),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Completed','Cancelled')),
  completed_record_id INTEGER UNIQUE REFERENCES irrigation_records(id) ON DELETE SET NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (source_id,land_id) REFERENCES water_sources(id,land_id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (crop_id,land_id) REFERENCES crop_plans(id,land_id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX IF NOT EXISTS irrigation_schedules_land_date_idx ON irrigation_schedules(land_id,planned_date);
CREATE INDEX IF NOT EXISTS irrigation_schedules_source_idx ON irrigation_schedules(source_id);
CREATE INDEX IF NOT EXISTS irrigation_schedules_crop_idx ON irrigation_schedules(crop_id);
-- Member registration is not administrator authorization; grant this explicitly.
ALTER TABLE members ADD COLUMN IF NOT EXISTS is_water_admin BOOLEAN NOT NULL DEFAULT false;

/* Crop management extension: reuse crop_plans and the existing foreign keys. */
ALTER TABLE crop_plans ADD COLUMN IF NOT EXISTS crop_role TEXT NOT NULL DEFAULT 'Primary' CHECK (crop_role IN ('Primary','Secondary'));
ALTER TABLE crop_plans ADD COLUMN IF NOT EXISTS sowing_method TEXT;
ALTER TABLE crop_plans ADD COLUMN IF NOT EXISTS seed_type TEXT;
ALTER TABLE crop_plans ADD COLUMN IF NOT EXISTS expected_duration_days INTEGER CHECK (expected_duration_days BETWEEN 1 AND 3650);
ALTER TABLE crop_plans ADD COLUMN IF NOT EXISTS updated_harvest_date DATE;
CREATE TABLE IF NOT EXISTS crop_cycles (
  id SERIAL PRIMARY KEY, crop_id INTEGER NOT NULL UNIQUE REFERENCES crop_plans(id) ON DELETE CASCADE,
  planting_date DATE NOT NULL, model TEXT NOT NULL, input_snapshot JSONB NOT NULL, generated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS crop_cycle_stages (
  id SERIAL PRIMARY KEY, cycle_id INTEGER NOT NULL REFERENCES crop_cycles(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position>0), name TEXT NOT NULL, description TEXT NOT NULL,
  estimated_start DATE NOT NULL, estimated_end DATE NOT NULL CHECK (estimated_end>=estimated_start),
  guidance JSONB NOT NULL, actual_completed DATE, UNIQUE(cycle_id,position)
);
CREATE TABLE IF NOT EXISTS crop_growth_updates (
  id SERIAL PRIMARY KEY, crop_id INTEGER NOT NULL REFERENCES crop_plans(id) ON DELETE CASCADE,
  stage_id INTEGER REFERENCES crop_cycle_stages(id) ON DELETE SET NULL,
  observation_date DATE NOT NULL, event TEXT NOT NULL CHECK(event IN ('Observation','Planting confirmed','Stage completed','Flowering','Fruiting','Problem reported','Progress update')),
  reported_progress INTEGER CHECK(reported_progress BETWEEN 0 AND 100), observations TEXT, problems TEXT, notes TEXT,
  revised_harvest_date DATE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(id,crop_id)
);
CREATE INDEX IF NOT EXISTS crop_growth_updates_crop_idx ON crop_growth_updates(crop_id,observation_date DESC,id DESC);
CREATE TABLE IF NOT EXISTS crop_analysis_reports (
  id SERIAL PRIMARY KEY, crop_id INTEGER NOT NULL REFERENCES crop_plans(id) ON DELETE CASCADE,
  model TEXT NOT NULL, growth_stage TEXT, input_snapshot JSONB NOT NULL, input_hash TEXT NOT NULL,
  report JSONB NOT NULL, generated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crop_analysis_reports_crop_idx ON crop_analysis_reports(crop_id,id DESC);
CREATE TABLE IF NOT EXISTS crop_harvest_records (
  id SERIAL PRIMARY KEY, crop_id INTEGER NOT NULL REFERENCES crop_plans(id) ON DELETE CASCADE,
  harvest_date DATE NOT NULL, quantity NUMERIC(16,3) NOT NULL CHECK(quantity>0),
  yield_unit TEXT NOT NULL CHECK(yield_unit IN ('Kg','Quintal','Tonne')), grade TEXT, notes TEXT,
  final_batch BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(id,crop_id)
);
CREATE INDEX IF NOT EXISTS crop_harvest_records_crop_idx ON crop_harvest_records(crop_id,harvest_date DESC);
CREATE UNIQUE INDEX IF NOT EXISTS crop_harvest_one_final_idx ON crop_harvest_records(crop_id) WHERE final_batch;
CREATE TABLE IF NOT EXISTS crop_record_photos (
  id SERIAL PRIMARY KEY, crop_id INTEGER NOT NULL REFERENCES crop_plans(id) ON DELETE CASCADE,
  update_id INTEGER, harvest_id INTEGER, mime TEXT NOT NULL CHECK(mime IN ('image/jpeg','image/png','image/webp')),
  content BYTEA NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 3145728), created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK((update_id IS NOT NULL)::int+(harvest_id IS NOT NULL)::int=1),
  FOREIGN KEY(update_id,crop_id) REFERENCES crop_growth_updates(id,crop_id) ON DELETE CASCADE,
  FOREIGN KEY(harvest_id,crop_id) REFERENCES crop_harvest_records(id,crop_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS crop_record_photos_crop_idx ON crop_record_photos(crop_id);
ALTER TABLE members ADD COLUMN IF NOT EXISTS is_crop_admin BOOLEAN NOT NULL DEFAULT false;

-- Crop protection. No product registrations are seeded: a qualified catalogue
-- administrator must enter verified jurisdiction-specific label and approval data.
CREATE TABLE IF NOT EXISTS protection_issues (
  id SERIAL PRIMARY KEY,
  land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE RESTRICT,
  crop_id INTEGER NOT NULL,
  issue_type TEXT NOT NULL CHECK(issue_type IN ('Weed','Pest','Disease')),
  symptoms TEXT NOT NULL CHECK(length(symptoms) BETWEEN 1 AND 2000),
  observations TEXT NOT NULL DEFAULT '',
  affected_area NUMERIC(12,3) NOT NULL CHECK(affected_area > 0),
  area_unit TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('Low','Moderate','High','Severe')),
  observed_on DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open','Monitoring','Resolved')),
  follow_up_on DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY(crop_id,land_id) REFERENCES crop_plans(id,land_id) ON DELETE RESTRICT,
  UNIQUE(id,crop_id,land_id)
);
CREATE TABLE IF NOT EXISTS protection_photos (
  id SERIAL PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES protection_issues(id) ON DELETE CASCADE,
  mime TEXT NOT NULL CHECK(mime='image/jpeg'),
  content BYTEA NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 1048576)
);
CREATE TABLE IF NOT EXISTS protection_analyses (
  id SERIAL PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES protection_issues(id) ON DELETE CASCADE,
  model TEXT NOT NULL,
  used_photos BOOLEAN NOT NULL DEFAULT FALSE,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS protection_followups (
  id SERIAL PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES protection_issues(id) ON DELETE CASCADE,
  observed_on DATE NOT NULL,
  observations TEXT NOT NULL CHECK(length(observations) BETWEEN 1 AND 2000),
  status TEXT NOT NULL CHECK(status IN ('Open','Monitoring','Resolved')),
  next_follow_up DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- A row represents ONE exact authorized crop/target/application method/use.
-- Each distinct label revision must be separately reviewed, not guessed.
CREATE TABLE IF NOT EXISTS protection_labels (
  id SERIAL PRIMARY KEY,
  registration_number TEXT NOT NULL,
  product_name TEXT NOT NULL,
  active_ingredient TEXT NOT NULL,
  formulation TEXT NOT NULL,
  country TEXT NOT NULL,
  state TEXT NOT NULL,
  crop_name TEXT NOT NULL,
  target TEXT NOT NULL,
  issue_type TEXT NOT NULL CHECK(issue_type IN ('Weed','Pest','Disease')),
  application_method TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('Registered','Restricted','Banned','Suspended','Expired','Unregistered')),
  registration_valid_from DATE NOT NULL,
  registration_expires_on DATE NOT NULL,
  checked_on DATE NOT NULL,
  review_due_on DATE NOT NULL,
  label_revision TEXT NOT NULL,
  source_url TEXT NOT NULL,
  verified_by TEXT NOT NULL,
  dose_min NUMERIC(15,6) NOT NULL CHECK(dose_min > 0),
  dose_max NUMERIC(15,6) NOT NULL CHECK(dose_max >= dose_min),
  dose_unit TEXT NOT NULL CHECK(dose_unit IN ('g/ha','kg/ha','mL/ha','L/ha')),
  phi_days INTEGER NOT NULL CHECK(phi_days >= 0),
  rei_hours INTEGER NOT NULL CHECK(rei_hours >= 0),
  max_applications INTEGER NOT NULL CHECK(max_applications > 0),
  min_interval_days INTEGER NOT NULL CHECK(min_interval_days >= 0),
  safety_instructions TEXT NOT NULL CHECK(length(safety_instructions)>0),
  use_conditions TEXT NOT NULL CHECK(length(use_conditions)>0),
  CHECK(registration_valid_from <= registration_expires_on),
  CHECK(checked_on <= review_due_on),
  UNIQUE(registration_number,country,state,crop_name,target,application_method,label_revision)
);
CREATE TABLE IF NOT EXISTS protection_approvals (
  id SERIAL PRIMARY KEY,
  farmer_id TEXT NOT NULL REFERENCES farmers(farmer_id) ON DELETE RESTRICT,
  label_id INTEGER NOT NULL REFERENCES protection_labels(id) ON DELETE RESTRICT,
  crop_id INTEGER NOT NULL REFERENCES crop_plans(id) ON DELETE RESTRICT,
  approval_reference TEXT NOT NULL,
  approving_authority TEXT NOT NULL,
  verified_by TEXT NOT NULL,
  valid_from DATE NOT NULL,
  valid_until DATE NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK(valid_until >= valid_from),
  UNIQUE(farmer_id,label_id,crop_id,approval_reference)
);
CREATE TABLE IF NOT EXISTS protection_treatments (
  id SERIAL PRIMARY KEY,
  land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE RESTRICT,
  crop_id INTEGER NOT NULL,
  issue_id INTEGER,
  kind TEXT NOT NULL CHECK(kind IN ('Weeding','Spray','Other control')),
  method TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL,
  area_treated NUMERIC(12,3) NOT NULL CHECK(area_treated>0),
  area_unit TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  label_id INTEGER REFERENCES protection_labels(id) ON DELETE RESTRICT,
  approval_id INTEGER REFERENCES protection_approvals(id) ON DELETE RESTRICT,
  label_snapshot JSONB,
  dose NUMERIC(15,6),
  batch_number TEXT,
  batch_expires_on DATE,
  harvest_after TIMESTAMPTZ,
  reentry_after TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY(crop_id,land_id) REFERENCES crop_plans(id,land_id) ON DELETE RESTRICT,
  FOREIGN KEY(issue_id,crop_id,land_id) REFERENCES protection_issues(id,crop_id,land_id) ON DELETE RESTRICT,
  CHECK((kind='Spray' AND label_id IS NOT NULL AND label_snapshot IS NOT NULL AND dose>0 AND batch_number IS NOT NULL AND batch_expires_on IS NOT NULL AND harvest_after IS NOT NULL AND reentry_after IS NOT NULL)
    OR (kind<>'Spray' AND label_id IS NULL AND label_snapshot IS NULL AND dose IS NULL AND approval_id IS NULL AND harvest_after IS NULL AND reentry_after IS NULL))
);
CREATE INDEX IF NOT EXISTS protection_issue_land_idx ON protection_issues(land_id,crop_id);
CREATE INDEX IF NOT EXISTS protection_treatment_land_idx ON protection_treatments(land_id,applied_at DESC);
CREATE INDEX IF NOT EXISTS protection_followup_issue_idx ON protection_followups(issue_id);
CREATE INDEX IF NOT EXISTS protection_analysis_issue_idx ON protection_analyses(issue_id);
CREATE INDEX IF NOT EXISTS protection_photo_issue_idx ON protection_photos(issue_id);
