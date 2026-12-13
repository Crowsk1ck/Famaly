-- Tactical CAPT strategies: independent of the existing event calendar.
CREATE TABLE IF NOT EXISTS capt_strategies (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 location TEXT NOT NULL DEFAULT 'church',
 map_id TEXT NOT NULL DEFAULT 'default',
 description TEXT NOT NULL DEFAULT '',
 phase TEXT NOT NULL DEFAULT 'preparation',
 layers_json TEXT NOT NULL DEFAULT '[]',
 created_by TEXT NOT NULL,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_capt_strategies_updated ON capt_strategies(updated_at);
