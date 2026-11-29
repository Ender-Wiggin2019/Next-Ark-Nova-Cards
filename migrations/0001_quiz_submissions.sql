-- Anonymous submissions are keyed by a server-derived device id, never by the
-- display name supplied by the browser.  The unique key makes retries
-- idempotent and keeps quiz totals equal to COUNT(*) of real submissions.
CREATE TABLE IF NOT EXISTS quiz_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seed TEXT NOT NULL,
  device_id TEXT NOT NULL,
  name TEXT NOT NULL,
  cards_json TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (seed, device_id)
);

CREATE INDEX IF NOT EXISTS quiz_submissions_seed_idx
  ON quiz_submissions (seed, created_at, id);
