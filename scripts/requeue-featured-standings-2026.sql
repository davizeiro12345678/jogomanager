-- One-time repair for the 12 public league tables imported on 2026-10-18.
-- Dry run with psql -v ON_ERROR_STOP=1 -f scripts/requeue-featured-standings-2026.sql.
-- Confirm 12 eligible jobs in staging and deploy the Edge worker with
-- standings payload validation before committing an approved production run.
-- For that run, change the final ROLLBACK to COMMIT in an operator copy.
-- The existing worker claims the jobs and enforces its normal provider quota.
-- A receipt with no changes can leave the serving payload's updated_at intact.

BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '20s';

DO $repair$
DECLARE
  changed integer;
BEGIN
  -- Share the claim lock so workers cannot pick up partially prepared jobs.
  PERFORM pg_advisory_xact_lock(724019101);

  WITH featured(league_id) AS (
    VALUES (39), (61), (71), (72), (78), (88), (94), (128), (135), (140), (253), (262)
  )
  UPDATE football_import_private.jobs AS job
  SET status = 'pending', retry_at = now(), completed_at = NULL, cache_hash = NULL
  FROM featured
  JOIN public.official_leagues AS league ON league.source_id = 'af:' || featured.league_id
  JOIN public.api_football_data AS serving
    ON serving.kind = 'standings' AND serving.ref = featured.league_id || ':' || league.current_season
  WHERE league.current_season = '2026'
    AND job.path = '/standings?league=' || featured.league_id || '&season=' || league.current_season
    AND job.kind = 'standings'
    AND job.meta @> '{"current":true}'::jsonb
    AND job.status = 'done'
    AND job.imported_checkpoint
    AND job.attempts < 8
    AND job.provider_requests = 0
    AND job.lease_token IS NULL
    AND job.lease_until IS NULL
    AND job.cached_body IS NULL
    AND job.received IS NULL
    AND job.error IS NULL
    AND job.completed_at >= timestamptz '2026-10-18 00:00:00+00'
    AND job.completed_at < timestamptz '2026-10-19 00:00:00+00'
    AND serving.updated_at >= timestamptz '2026-10-18 00:00:00+00'
    AND serving.updated_at < timestamptz '2026-10-19 00:00:00+00'
    AND NOT EXISTS (
      SELECT 1 FROM football_import_private.receipts AS receipt WHERE receipt.path = job.path
    );

  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed NOT IN (0, 12) THEN
    RAISE EXCEPTION 'Expected all 12 featured standings jobs or none, found % eligible jobs', changed;
  END IF;
  RAISE NOTICE 'Featured standings jobs queued in this transaction: %', changed;
END
$repair$;

ROLLBACK;
