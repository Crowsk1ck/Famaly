-- Shared planner for GRIZZLY website and future Discord bot.
CREATE TABLE IF NOT EXISTS planner_items (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 category TEXT NOT NULL DEFAULT 'event',
 starts_at TEXT NOT NULL,
 ends_at TEXT,
 status TEXT NOT NULL DEFAULT 'planned',
 created_by TEXT NOT NULL,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_planner_items_start ON planner_items(starts_at);
CREATE INDEX IF NOT EXISTS idx_planner_items_status ON planner_items(status,starts_at);
