-- Fields and tags used by the Resources matching quiz.
-- Quiz answers and saved resources stay on the device; nothing about the user
-- is stored here.
--
-- Confidential locations: address_confidential only controls what the app
-- shows. Do NOT store a confidential street address or coordinates in these
-- tables, because the app's key can read them.

alter table public.resource
  add column if not exists is_national boolean not null default false,
  add column if not exists address_confidential boolean not null default false,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

alter table public.resource_service_area
  add column if not exists county text;

create table if not exists public.resource_tag (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resource (id) on delete cascade,
  tag text not null,
  unique (resource_id, tag)
);

alter table public.resource_tag enable row level security;
revoke all on public.resource_tag from anon, authenticated;
grant select on public.resource_tag to anon, authenticated;

drop policy if exists "Anyone can read resource tags" on public.resource_tag;
create policy "Anyone can read resource tags"
  on public.resource_tag for select
  to anon, authenticated
  using (true);
