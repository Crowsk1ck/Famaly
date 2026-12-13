-- Persist a shared approved map image for each strategy without touching existing R2 resources.
ALTER TABLE capt_strategies ADD COLUMN map_url TEXT NOT NULL DEFAULT '';
