-- =========================================================
-- collection_imports.sql
-- Collections whose import has not finished. On this device only: not synced, not logged
-- =========================================================
-- ---------------------------------------------------------
-- Local table
-- ---------------------------------------------------------
-- An import writes its collection in several transactions (one per sync request). The row goes
-- in with the first and out with the last; the rack hides the collection meanwhile
CREATE TABLE IF NOT EXISTS collection_imports(
  collection_id uuid PRIMARY KEY
);

-- ---------------------------------------------------------
-- Cleanup on start
-- ---------------------------------------------------------
-- An import cut off by a closed or reloaded tab: its collection goes, here and on the server.
-- Runs with every start, before the sync, through the view so the delete is logged
DELETE FROM collections WHERE id IN (SELECT collection_id FROM collection_imports);
DELETE FROM collection_imports;
