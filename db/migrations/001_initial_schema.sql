CREATE TABLE IF NOT EXISTS migration_batches (
  id uuid PRIMARY KEY,
  source_name text NOT NULL,
  source_sha256 text NOT NULL,
  schema_version integer NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  record_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (source_sha256, schema_version)
);

CREATE TABLE IF NOT EXISTS opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id text NOT NULL UNIQUE,
  import_batch_id uuid REFERENCES migration_batches(id),
  raw_import jsonb NOT NULL,
  imported_sha256 text NOT NULL,
  title text NOT NULL,
  issuer text,
  track text,
  channel text,
  source_url text,
  source_tab text,
  source_row integer,
  imported_status text,
  imported_fit text,
  imported_decision text,
  imported_deadline_text text,
  team_status text,
  team_decision text,
  owner text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS opportunity_aliases (
  legacy_id text PRIMARY KEY,
  canonical_legacy_id text NOT NULL REFERENCES opportunities(legacy_id),
  relationship text NOT NULL DEFAULT 'possible_duplicate',
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (legacy_id <> canonical_legacy_id)
);

CREATE TABLE IF NOT EXISTS app_users (
  subject text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('viewer','coordinator','reviewer','admin')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS opportunity_revisions (
  id bigserial PRIMARY KEY,
  opportunity_legacy_id text NOT NULL REFERENCES opportunities(legacy_id),
  actor text NOT NULL,
  row_version integer NOT NULL,
  before_value jsonb NOT NULL,
  after_value jsonb NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (opportunity_legacy_id, row_version)
);

CREATE TABLE IF NOT EXISTS sources (
  id text PRIMARY KEY,
  import_batch_id uuid REFERENCES migration_batches(id),
  raw_import jsonb NOT NULL,
  imported_sha256 text NOT NULL,
  name text NOT NULL,
  url text,
  access text,
  cadence text,
  approval_status text NOT NULL DEFAULT 'unreviewed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS source_endpoints (
  id bigserial PRIMARY KEY,
  source_id text NOT NULL REFERENCES sources(id),
  canonical_url text NOT NULL,
  role text NOT NULL DEFAULT 'listing',
  cadence text,
  access_type text NOT NULL DEFAULT 'manual',
  owner text,
  approval_status text NOT NULL DEFAULT 'unapproved',
  approved_by text REFERENCES app_users(subject),
  approved_at timestamptz,
  enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id, canonical_url),
  CHECK (NOT enabled OR (approval_status = 'approved' AND approved_by IS NOT NULL AND approved_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS follow_ups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_legacy_id text NOT NULL REFERENCES opportunities(legacy_id),
  imported_key text NOT NULL,
  raw_import jsonb NOT NULL,
  owner text,
  due_on date,
  due_at timestamptz,
  notes text,
  status text,
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (opportunity_legacy_id, imported_key)
);

CREATE TABLE IF NOT EXISTS review_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_legacy_id text NOT NULL REFERENCES opportunities(legacy_id),
  imported_key text NOT NULL,
  raw_import jsonb NOT NULL,
  review_state text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (opportunity_legacy_id, imported_key)
);

CREATE TABLE IF NOT EXISTS source_reviews (
  source_id text PRIMARY KEY REFERENCES sources(id),
  reviewed_on date NOT NULL,
  raw_import jsonb NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS review_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_legacy_id text NOT NULL REFERENCES opportunities(legacy_id),
  review_type text NOT NULL,
  proposed_value jsonb NOT NULL,
  evidence_id uuid,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','accepted','rejected','held')),
  created_by text NOT NULL,
  reviewed_by text,
  review_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

CREATE TABLE IF NOT EXISTS notice_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id text REFERENCES sources(id),
  publisher_reference text,
  canonical_url text NOT NULL,
  observed_at timestamptz NOT NULL,
  content_sha256 text NOT NULL,
  payload jsonb NOT NULL,
  UNIQUE (source_id, canonical_url, content_sha256)
);

CREATE TABLE IF NOT EXISTS evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id uuid REFERENCES notice_observations(id),
  opportunity_legacy_id text REFERENCES opportunities(legacy_id),
  document_url text,
  page_or_clause text,
  excerpt text,
  captured_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS deadline_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_legacy_id text NOT NULL REFERENCES opportunities(legacy_id),
  event_type text NOT NULL,
  source_text text NOT NULL,
  source_date date,
  source_time time,
  source_timezone text,
  source_precision text NOT NULL,
  deadline_utc timestamptz,
  evidence_id uuid REFERENCES evidence(id),
  review_state text NOT NULL DEFAULT 'needs_review',
  reviewer text,
  reviewed_at timestamptz,
  supersedes_id uuid REFERENCES deadline_versions(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scan_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id text NOT NULL REFERENCES sources(id),
  started_at timestamptz NOT NULL,
  finished_at timestamptz,
  result text NOT NULL,
  result_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_detail text
);

CREATE TABLE IF NOT EXISTS audit_events (
  id bigserial PRIMARY KEY,
  actor text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_key text NOT NULL,
  before_value jsonb,
  after_value jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS opportunities_team_status_idx ON opportunities(team_status);
CREATE INDEX IF NOT EXISTS opportunities_issuer_idx ON opportunities(issuer);
CREATE INDEX IF NOT EXISTS deadlines_review_idx ON deadline_versions(review_state, created_at DESC);
CREATE INDEX IF NOT EXISTS scans_source_started_idx ON scan_runs(source_id, started_at DESC);
CREATE INDEX IF NOT EXISTS audit_entity_idx ON audit_events(entity_type, entity_key, created_at DESC);
