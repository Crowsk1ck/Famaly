-- Fixed-window guest request quotas; does not change existing GRIZZLY users or strategies.
CREATE TABLE IF NOT EXISTS capt_guest_limits (
  quota_key TEXT PRIMARY KEY,
  used INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_capt_guest_limits_expiry ON capt_guest_limits(expires_at);
