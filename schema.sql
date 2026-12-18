-- Chervro Global Consult Ltd - certificate register
-- Paste this whole file into the D1 console once, then press Execute.

CREATE TABLE IF NOT EXISTS certificates (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  email          TEXT,
  programme      TEXT NOT NULL,
  start_date     TEXT,
  end_date       TEXT,
  issued         TEXT NOT NULL,
  remarks        TEXT,
  revoked        INTEGER NOT NULL DEFAULT 0,
  revoked_reason TEXT,
  created_at     TEXT NOT NULL,
  issued_by      TEXT
);

CREATE INDEX IF NOT EXISTS idx_certificates_created ON certificates(created_at);
CREATE INDEX IF NOT EXISTS idx_certificates_name    ON certificates(name);
