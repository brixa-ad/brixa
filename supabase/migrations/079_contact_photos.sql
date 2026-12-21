-- =====================================================================
-- BRIXA — migration 079: photos of the people
--   • a contact of the phone book and a client may have a photo; the phone
--     book shows it beside the name;
--   • a contact who becomes a client keeps the photo.
-- Run once in Supabase → SQL Editor → New query → Run (after 078).
-- Safe to run twice.
-- =====================================================================

-- the photo's file: <who added it>/<name>.jpg
alter table public.phonebook
  add column if not exists photo_path text check (photo_path is null or char_length(photo_path) <= 200);
alter table public.clients
  add column if not exists photo_path text check (photo_path is null or char_length(photo_path) <= 200);

-- The files aren't public: a photo is seen by whoever added it, and a client's photo by whoever sees the client.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contact-photos', 'contact-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "contact photos: read" on storage.objects;
drop policy if exists "contact photos: upload" on storage.objects;
drop policy if exists "contact photos: delete" on storage.objects;

create policy "contact photos: read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'contact-photos'
    and (
      split_part(name, '/', 1) = auth.uid()::text
      or exists (select 1 from public.clients c where c.photo_path = objects.name)
    )
  );
create policy "contact photos: upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'contact-photos' and split_part(name, '/', 1) = auth.uid()::text);
create policy "contact photos: delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'contact-photos' and split_part(name, '/', 1) = auth.uid()::text);

-- Everybody to call (078), now with the photo.
create or replace function public.phone_people(target_org uuid)
returns table (source text, id uuid, full_name text, phone_normalized text, shelf text, about text,
               birth_day smallint, birth_month smallint, birth_year smallint, name_day smallint, name_month smallint, card jsonb)
language sql
stable
set search_path = public
as $$
  select 'contact'::text, b.id, b.full_name, b.phone_normalized, coalesce(b.category, 'none'),
         concat_ws(' ', b.full_name, b.phone, b.phone2, b.chat_phone, b.email, b.company, b.job, b.address, b.family, b.interests, b.met, b.notes),
         b.birth_day, b.birth_month, b.birth_year, b.name_day, b.name_month,
         jsonb_build_object(
           'phone', b.phone, 'phone2', b.phone2, 'chat_phone', b.chat_phone, 'email', b.email, 'socials', b.socials, 'category', b.category,
           'company', b.company, 'job', b.job, 'address', b.address, 'family', b.family, 'interests', b.interests, 'met', b.met, 'notes', b.notes,
           'types', null, 'client_class', null, 'photo_path', b.photo_path)
  from public.phonebook b
  where b.organization_id = target_org and b.created_by = auth.uid()
    and not exists (
      select 1 from public.clients c
      where c.organization_id = b.organization_id and c.responsible_broker_id is not null
        and (c.id = b.client_id or c.phone_normalized = b.phone_normalized)
    )
    and not exists (
      select 1 from public.partners p where p.organization_id = b.organization_id and p.phone_normalized = b.phone_normalized
    )
  union all
  select 'client', c.id, c.full_name, c.phone_normalized, 'clients',
         concat_ws(' ', c.full_name, c.phone, c.email, c.notes),
         c.birth_day, c.birth_month, null::smallint, null::smallint, null::smallint,
         jsonb_build_object('phone', c.phone, 'email', c.email, 'socials', c.socials, 'types', c.types, 'client_class', c.client_class, 'photo_path', c.photo_path)
  from public.clients c
  where c.organization_id = target_org and c.responsible_broker_id is not null
  union all
  select 'partner', p.id, p.full_name, p.phone_normalized, 'partners',
         concat_ws(' ', p.full_name, p.phone, p.email, p.agency, p.notes),
         null::smallint, null::smallint, null::smallint, null::smallint, null::smallint,
         jsonb_build_object('phone', p.phone, 'email', p.email, 'socials', p.socials, 'company', p.agency)
  from public.partners p
  where p.organization_id = target_org;
$$;

revoke execute on function public.phone_people(uuid) from public, anon;
grant execute on function public.phone_people(uuid) to authenticated;

-- A contact becomes a client (078): the photo goes along.
create or replace function public.contact_to_client(contact uuid, client_type text)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  b public.phonebook;
  found_id uuid;
  known text;
begin
  if client_type is null or client_type not in ('buyer', 'seller', 'tenant', 'landlord', 'investor') then
    raise exception 'unknown client type' using errcode = '22023';
  end if;
  select * into b from public.phonebook where id = contact and created_by = auth.uid() for update;
  if b.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  select c.id into found_id
  from public.clients c
  where c.organization_id = b.organization_id and c.responsible_broker_id is not null
    and (c.id = b.client_id or c.phone_normalized = b.phone_normalized)
  limit 1;

  if found_id is null then
    known := concat_ws(E'\n',
      b.notes,
      'Втори телефон: ' || b.phone2,
      'Viber / WhatsApp: ' || b.chat_phone,
      'Фирма: ' || coalesce(b.company || ', ' || b.job, b.company),
      case when b.company is null then 'Длъжност: ' || b.job end,
      'Адрес: ' || b.address,
      'Семейство: ' || b.family,
      'Интереси: ' || b.interests,
      'Откъде се познаваме: ' || b.met,
      'Имен ден: ' || b.name_day || '.' || lpad(b.name_month::text, 2, '0')
    );
    insert into public.clients (organization_id, responsible_broker_id, created_by, full_name, phone, email, types, client_class, stage, notes,
                                socials, birth_day, birth_month, photo_path)
    values (b.organization_id, auth.uid(), auth.uid(), b.full_name, coalesce(b.phone, b.chat_phone, b.phone2), b.email, array[client_type], 'C', 'new_contact',
            left(nullif(known, ''), 5000), b.socials, b.birth_day, b.birth_month, b.photo_path)
    returning id into found_id;
  elsif b.email is not null or b.birth_day is not null or b.socials <> '{}'::jsonb or b.photo_path is not null then
    update public.clients c
    set email = coalesce(c.email, b.email),
        socials = b.socials || c.socials,
        photo_path = coalesce(c.photo_path, b.photo_path),
        birth_day = case when c.birth_day is null then b.birth_day else c.birth_day end,
        birth_month = case when c.birth_day is null then b.birth_month else c.birth_month end
    where c.id = found_id;
  end if;

  update public.phonebook set client_id = found_id where id = b.id;
  return found_id;
end;
$$;

revoke execute on function public.contact_to_client(uuid, text) from public, anon;
grant execute on function public.contact_to_client(uuid, text) to authenticated;
