-- Admissions control account access only; never grant workspace membership.
CREATE TABLE auth_admissions (
  email TEXT PRIMARY KEY CHECK (email = lower(trim(email))),
  granted_at TEXT NOT NULL,
  revoked_at TEXT
) STRICT;
CREATE UNIQUE INDEX idx_users_normalized_email ON users(lower(email));
