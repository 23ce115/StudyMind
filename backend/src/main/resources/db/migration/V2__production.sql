-- Production launch: Google sign-in, email verification, password reset, AI usage limits.

ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;   -- Google-only accounts have no password
ALTER TABLE users ADD COLUMN email_verified boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN google_sub varchar(64) UNIQUE;
ALTER TABLE users ADD COLUMN avatar_url text;
ALTER TABLE users ADD COLUMN plan varchar(20) NOT NULL DEFAULT 'free';
UPDATE users SET email_verified = true;                       -- existing (demo) accounts count as verified

-- One-time links sent by email. Only a SHA-256 hash of the token is stored.
CREATE TABLE auth_tokens (
  token_hash  varchar(64) PRIMARY KEY,
  user_id     varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     varchar(20) NOT NULL,          -- 'verify' or 'reset'
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz
);
CREATE INDEX ON auth_tokens(user_id);

-- How many AI actions and uploads each user made per day.
CREATE TABLE usage_counters (
  user_id  varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day      date NOT NULL,
  kind     varchar(20) NOT NULL,             -- 'ai' or 'upload'
  count    int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day, kind)
);
