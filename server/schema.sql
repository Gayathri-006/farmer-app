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