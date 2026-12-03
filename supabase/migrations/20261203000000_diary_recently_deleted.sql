-- Recently Deleted for the Diary. Deleting an entry sets deleted_at instead of
-- removing the row, so it can be restored for 30 days. After that, a daily job
-- erases it from the table for good. Keep 30 in sync with
-- RECENTLY_DELETED_DAYS in src/utils/journalDates.ts.

alter table public."Diary" add column if not exists deleted_at timestamptz;

create extension if not exists pg_cron;

-- Runs every day at 3:00 UTC. Scheduling the same name again replaces the job.
select cron.schedule(
  'erase-expired-diary-entries',
  '0 3 * * *',
  $$delete from public."Diary" where deleted_at < now() - interval '30 days'$$
);
