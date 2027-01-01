BEGIN;
ALTER TABLE members ADD COLUMN IF NOT EXISTS staff_role text;
UPDATE members SET staff_role=CASE WHEN is_admin THEN 'administrator' ELSE 'pending' END WHERE staff_role IS NULL;
ALTER TABLE members ALTER COLUMN staff_role SET DEFAULT 'pending';
ALTER TABLE members ALTER COLUMN staff_role SET NOT NULL;
CREATE TABLE IF NOT EXISTS operations_records(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 kind text NOT NULL,
 farmer_id text NOT NULL REFERENCES farmers(farmer_id),
 land_id integer REFERENCES lands(id),
 crop_id integer REFERENCES crop_plans(id),
 cycle_id integer REFERENCES crop_cycles(id),
 parent_id bigint REFERENCES operations_records(id),
 record_date date NOT NULL,
 title text NOT NULL,
 status text NOT NULL,
 quantity numeric(18,3) NOT NULL DEFAULT 0 CHECK(quantity>=0),
 amount numeric(18,2) NOT NULL DEFAULT 0 CHECK(amount>=0),
 data jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(data)='object'),
 actor text NOT NULL,
 request_id uuid NOT NULL UNIQUE,
 fingerprint text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(crop_id,land_id) REFERENCES crop_plans(id,land_id)
);
CREATE INDEX IF NOT EXISTS operations_scope_idx ON operations_records(kind,farmer_id,record_date DESC);
CREATE INDEX IF NOT EXISTS operations_parent_idx ON operations_records(parent_id);
CREATE TABLE IF NOT EXISTS operations_audit(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 record_id bigint NOT NULL REFERENCES operations_records(id),
 actor text NOT NULL, action text NOT NULL, before_status text, after_status text NOT NULL,
 occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS operations_journals(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 source_id bigint NOT NULL REFERENCES operations_records(id),
 event text NOT NULL, UNIQUE(source_id,event),
 farmer_id text NOT NULL REFERENCES farmers(farmer_id),
 posted_on date NOT NULL,
 debit_account text NOT NULL, credit_account text NOT NULL,
 amount numeric(18,2) NOT NULL CHECK(amount>0),
 CHECK(debit_account<>credit_account)
);
CREATE TABLE IF NOT EXISTS operations_stock_links(
 operation_id bigint PRIMARY KEY REFERENCES operations_records(id),
 production_kind text NOT NULL,
 production_id bigint NOT NULL,
 UNIQUE(production_kind,production_id),
 FOREIGN KEY(production_kind,production_id) REFERENCES production_records(kind,id)
);
CREATE TABLE IF NOT EXISTS operations_staff_audit(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 member_id integer NOT NULL REFERENCES members(id),
 actor_id integer NOT NULL REFERENCES members(id),
 old_role text NOT NULL, new_role text NOT NULL,
 occurred_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
