-- Signing in is now a one-time code emailed to the account's address, so an
-- account carries an email instead of a password. The old password and TOTP
-- columns stay in place but unused (SQLite cannot drop them).

ALTER TABLE users ADD COLUMN email TEXT;

CREATE UNIQUE INDEX users_email_idx ON users (email) WHERE email IS NOT NULL;

CREATE TABLE login_codes (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    consumed_at TEXT
);

CREATE INDEX login_codes_email_idx ON login_codes (email, created_at DESC);
