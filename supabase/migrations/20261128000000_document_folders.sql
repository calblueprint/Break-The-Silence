-- Add folder categorization details and editable details to document_names so 
-- moving folders or editing details never changes Storage paths or breaks shares.
alter table public.document_names
  add column folder text not null default 'everyday'
    check (folder in ('confidential', 'everyday', 'evidence')),
  add column notes text
    check (notes is null or char_length(notes) <= 500),
  add column updated_at timestamptz not null default now();

create index document_names_owner_folder_idx
  on public.document_names (owner_id, folder);