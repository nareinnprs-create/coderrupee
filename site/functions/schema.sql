-- D1 schema for the `coderrupee` database (uuid 97098b08-75e6-4eac-95ba-fc3d0dcfc867).
-- Apply with:
--   POST https://api.cloudflare.com/client/v4/accounts/{account}/d1/database/{uuid}/query
--   body: {"sql": "<statement>"}
-- The first four tables already exist in the live database; IF NOT EXISTS keeps this file safe to re-run.

CREATE TABLE IF NOT EXISTS api_key (
  hash TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  label TEXT,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);

CREATE TABLE IF NOT EXISTS spend_daily (
  day TEXT NOT NULL,
  project TEXT NOT NULL,
  model TEXT NOT NULL,
  owner TEXT NOT NULL,
  cost REAL NOT NULL DEFAULT 0,
  cache_savings REAL NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_read INTEGER NOT NULL DEFAULT 0,
  cache_write INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, project, model, owner)
);

CREATE TABLE IF NOT EXISTS share_link (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  project TEXT NOT NULL,
  url TEXT NOT NULL,
  owner TEXT NOT NULL,
  shared_at INTEGER NOT NULL,
  revoked_at INTEGER
);

CREATE TABLE IF NOT EXISTS artifact (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  html TEXT NOT NULL,
  owner TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS flag (
  name TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS crash (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  stack TEXT,
  app_version TEXT,
  platform TEXT,
  owner TEXT,
  report TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Serves the newest-100 list on /api/crashes.
CREATE INDEX IF NOT EXISTS crash_created_at ON crash (created_at DESC);

-- Per-user attach tokens. Only the sha256 hash is stored; the token is shown once to the client.
CREATE TABLE IF NOT EXISTS attach_token (
  hash TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  label TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER
);

CREATE INDEX IF NOT EXISTS attach_token_owner_idx ON attach_token (owner);

-- Who ran what on a team server: one row per prompt or tool call.
CREATE TABLE IF NOT EXISTS audit (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  owner TEXT NOT NULL,
  kind TEXT NOT NULL,
  detail TEXT,
  project TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS audit_created_at_idx ON audit (created_at);
CREATE INDEX IF NOT EXISTS audit_session_idx ON audit (session_id);
CREATE INDEX IF NOT EXISTS audit_owner_idx ON audit (owner);
