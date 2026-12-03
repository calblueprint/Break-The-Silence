-- The date the user picks for an entry, kept separate from created_at so
-- changing it never rewrites when the record was actually created.

alter table public."Diary" add column if not exists entry_date timestamptz;

-- Existing entries keep the date they show today. Only fills empty ones, so
-- running this again never undoes a date the user changed.
update public."Diary" set entry_date = created_at where entry_date is null;

alter table public."Diary"
  alter column entry_date set default now(),
  alter column entry_date set not null;
