-- Prevent duplicate shares for the same document and recipient.
create unique index if not exists document_shares_unique_idx
  on public.document_shares (owner_id, shared_with_id, file_path);

-- Share an owned document with another registered user by email.
create or replace function public.share_document_by_email(
  p_file_path text,
  p_recipient_email text
)
returns table (
  id uuid,
  file_path text,
  shared_with_id uuid,
  shared_with_email text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth, storage
as $$
declare
  v_owner_id uuid := auth.uid();
  v_recipient_id uuid;
  v_recipient_email text;
  v_share public.document_shares%rowtype;
begin
  if v_owner_id is null then
    raise exception 'Sign in again to share this document.';
  end if;

  if p_file_path is null or (storage.foldername(p_file_path))[1] <> v_owner_id::text then
    raise exception 'Only the owner can share this document.';
  end if;

  if not exists (
    select 1
    from storage.objects as obj
    where obj.bucket_id = 'documents_poc'
      and obj.name = p_file_path
  ) then
    raise exception 'Document not found.';
  end if;

  select u.id, u.email::text
  into v_recipient_id, v_recipient_email
  from auth.users as u
  where lower(u.email) = lower(btrim(p_recipient_email))
  limit 1;

  if v_recipient_id is null then
    raise exception 'No account found for that email address.';
  end if;

  if v_recipient_id = v_owner_id then
    raise exception 'You cannot share a document with yourself.';
  end if;

  if exists (
    select 1
    from public.document_shares as ds
    where ds.owner_id = v_owner_id
      and ds.shared_with_id = v_recipient_id
      and ds.file_path = p_file_path
  ) then
    raise exception 'This document is already shared with that person.';
  end if;

  insert into public.document_shares (owner_id, shared_with_id, file_path)
  values (v_owner_id, v_recipient_id, p_file_path)
  returning * into v_share;

  return query
  select
    v_share.id,
    v_share.file_path,
    v_share.shared_with_id,
    v_recipient_email,
    v_share.created_at;
end;
$$;

-- List active shares created by the signed-in owner, including recipient emails.
create or replace function public.get_my_document_shares(
  p_file_path text default null
)
returns table (
  id uuid,
  file_path text,
  shared_with_id uuid,
  shared_with_email text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_owner_id uuid := auth.uid();
begin
  if v_owner_id is null then
    return;
  end if;

  return query
  select
    ds.id,
    ds.file_path,
    ds.shared_with_id,
    coalesce(u.email::text, ds.shared_with_id::text) as shared_with_email,
    ds.created_at
  from public.document_shares as ds
  left join auth.users as u on u.id = ds.shared_with_id
  where ds.owner_id = v_owner_id
    and (p_file_path is null or ds.file_path = p_file_path)
  order by ds.created_at desc;
end;
$$;

revoke all on function public.share_document_by_email(text, text) from public, anon;
grant execute on function public.share_document_by_email(text, text) to authenticated;

revoke all on function public.get_my_document_shares(text) from public, anon;
grant execute on function public.get_my_document_shares(text) to authenticated;