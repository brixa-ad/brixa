-- =====================================================================
-- BRIXA — migration 078: the phone book
--   • everybody the broker knows, with a name and a phone — a person here
--     isn't a client: no follow-up, no reminders, nothing in the statistics;
--   • each one may get a kind (owner, builder, craftsman…), and with one tap
--     becomes a client (or stays just a contact);
--   • one list for looking a person up: the contacts, the clients and the
--     colleagues, by name, phone or a word in the note;
--   • many at once: from the phone (.vcf) or Excel.
-- Run once in Supabase → SQL Editor → New query → Run (after 077).
-- Safe to run twice.
-- =====================================================================

create table if not exists public.phonebook (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text check (phone is null or char_length(phone) <= 40),
  phone_normalized text generated always as (public.normalize_phone(phone)) stored,
  email text check (email is null or char_length(email) <= 200),
  category text check (category in ('owner', 'builder', 'craftsman', 'lawyer', 'bank', 'service', 'friend', 'other')),
  notes text check (notes is null or char_length(notes) <= 2000),
  -- the client they became (the client deleted: a contact again)
  client_id uuid references public.clients (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- one person per phone in a broker's phone book
create unique index if not exists phonebook_phone_unique
  on public.phonebook (organization_id, created_by, phone_normalized) where phone_normalized is not null;
create index if not exists phonebook_client_idx on public.phonebook (client_id) where client_id is not null;

drop trigger if exists phonebook_touch_updated_at on public.phonebook;
create trigger phonebook_touch_updated_at
  before update on public.phonebook
  for each row execute function public.touch_updated_at();

alter table public.phonebook enable row level security;

-- a phone book is personal: only the one who keeps it
drop policy if exists "phonebook: own" on public.phonebook;
create policy "phonebook: own" on public.phonebook
  for all to authenticated
  using (created_by = auth.uid() and public.is_org_member(organization_id))
  with check (
    created_by = auth.uid()
    and public.is_org_member(organization_id)
    and (client_id is null or public.can_view_client(client_id))
  );

-- Everybody to call: the contacts, the clients and the colleagues this person may see. Someone who is
-- a client (or a colleague) shows once, as that. `kind`: all, none (a contact with no kind yet), clients,
-- partners, or one of the kinds. Returns {total, counts: {kind: n}, rows: [...]}.
create or replace function public.phone_directory(target_org uuid, search text default null, kind text default 'all', page_size integer default 100)
returns jsonb
language sql
stable
set search_path = public
as $$
  with asked as (
    select
      -- "петров иван" finds "Иван Петров"
      array(
        select replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_')
        from unnest(regexp_split_to_array(lower(btrim(coalesce(search, ''))), '\s+')) w
        where w <> ''
      ) as words,
      -- a number, written any way: +359 88…, 0888…, or just its end
      case when btrim(coalesce(search, '')) ~ '^[0-9 +()./-]+$' and char_length(d.digits) >= 3 then
        case
          when d.digits like '00359%' then '0' || substr(d.digits, 6)
          when d.digits like '359%' and (btrim(search) like '+%' or char_length(d.digits) >= 11) then '0' || substr(d.digits, 4)
          else d.digits
        end
      end as number
    from (select regexp_replace(coalesce(search, ''), '\D', '', 'g') as digits) d
  ),
  people as (
    select 'contact'::text as source, b.id, b.full_name, b.phone, b.phone_normalized, b.email, b.category,
           null::text as company, b.notes, null::text[] as types, null::text as client_class,
           coalesce(b.category, 'none') as shelf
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
    select 'client', c.id, c.full_name, c.phone, c.phone_normalized, c.email, null, null, c.notes, c.types, c.client_class, 'clients'
    from public.clients c
    where c.organization_id = target_org and c.responsible_broker_id is not null
    union all
    select 'partner', p.id, p.full_name, p.phone, p.phone_normalized, p.email, null, p.agency, p.notes, null, null, 'partners'
    from public.partners p
    where p.organization_id = target_org
  ),
  found as (
    select pe.*
    from people pe, asked a
    where case
      when a.number is not null then
        pe.phone_normalized like '%' || a.number || '%'
        or regexp_replace(coalesce(pe.notes, ''), '\D', '', 'g') like '%' || a.number || '%'
      else not exists (
        select 1 from unnest(a.words) w
        where lower(concat_ws(' ', pe.full_name, pe.company, pe.email, pe.phone, pe.notes)) not like '%' || w || '%'
      )
    end
  ),
  shown as (
    select f.* from found f where kind = 'all' or f.shelf = kind
  )
  select jsonb_build_object(
    'total', (select count(*) from shown),
    'counts', (select coalesce(jsonb_object_agg(g.shelf, g.n), '{}'::jsonb) from (select f.shelf, count(*) as n from found f group by f.shelf) g),
    'rows', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'source', r.source, 'id', r.id, 'full_name', r.full_name, 'phone', r.phone, 'email', r.email, 'category', r.category,
        'company', r.company, 'notes', case when r.source = 'contact' then r.notes end, 'types', r.types, 'client_class', r.client_class
      ) order by lower(r.full_name), r.id), '[]'::jsonb)
      from (select s.* from shown s order by lower(s.full_name), s.id limit least(greatest(coalesce(page_size, 100), 1), 3000)) r
    )
  );
$$;

revoke execute on function public.phone_directory(uuid, text, text, integer) from public, anon;
grant execute on function public.phone_directory(uuid, text, text, integer) to authenticated;

-- A contact becomes a client: a new one with their name, phone, e-mail and note (class C, a new contact to
-- call), or the client already there with that phone. The rows go by the same rules as everywhere (RLS).
create or replace function public.contact_to_client(contact uuid, client_type text)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  b public.phonebook;
  found_id uuid;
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
    insert into public.clients (organization_id, responsible_broker_id, created_by, full_name, phone, email, types, client_class, stage, notes)
    values (b.organization_id, auth.uid(), auth.uid(), b.full_name, b.phone, b.email, array[client_type], 'C', 'new_contact', b.notes)
    returning id into found_id;
  end if;

  update public.phonebook set client_id = found_id where id = b.id;
  return found_id;
end;
$$;

revoke execute on function public.contact_to_client(uuid, text) from public, anon;
grant execute on function public.contact_to_client(uuid, text) to authenticated;

-- Many contacts: rows of {line, full_name, phone, email, notes, category}. Someone already in the phone
-- book, a client or a colleague (the same phone) is passed over.
create or replace function public.import_contacts(target_org uuid, rows jsonb)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  r jsonb;
  name text;
  number text;
  mail text;
  imported int := 0;
  skipped jsonb := '[]'::jsonb;
  errors jsonb := '[]'::jsonb;
begin
  if not public.is_org_member(target_org) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  for r in select value from jsonb_array_elements(coalesce(rows, '[]'::jsonb)) limit 500 loop
    number := left(nullif(btrim(coalesce(r ->> 'phone', '')), ''), 40);
    mail := left(nullif(btrim(coalesce(r ->> 'email', '')), ''), 200);
    name := left(btrim(coalesce(r ->> 'full_name', '')), 120);
    if char_length(name) < 2 then
      name := coalesce(number, mail, '');
    end if;
    if char_length(name) < 2 then
      errors := errors || jsonb_build_object('line', r -> 'line', 'reason', 'name');
      continue;
    end if;
    if public.normalize_phone(number) is null and mail is null then
      errors := errors || jsonb_build_object('line', r -> 'line', 'reason', 'phone');
      continue;
    end if;
    if exists (
      select 1 from public.clients c
      where c.organization_id = target_org and c.phone_normalized = public.normalize_phone(number)
    ) or exists (
      select 1 from public.partners p
      where p.organization_id = target_org and p.phone_normalized = public.normalize_phone(number)
    ) or (public.normalize_phone(number) is null and exists (
      select 1 from public.phonebook b
      where b.organization_id = target_org and b.created_by = auth.uid() and lower(b.email) = lower(mail)
    )) then
      skipped := skipped || jsonb_build_object('line', r -> 'line', 'name', name, 'phone', number);
      continue;
    end if;
    begin
      insert into public.phonebook (organization_id, created_by, full_name, phone, email, category, notes)
      values (
        target_org, auth.uid(), name, number, mail,
        case when r ->> 'category' in ('owner', 'builder', 'craftsman', 'lawyer', 'bank', 'service', 'friend', 'other') then r ->> 'category' end,
        left(nullif(btrim(coalesce(r ->> 'notes', '')), ''), 2000)
      );
      imported := imported + 1;
    exception
      when unique_violation then
        skipped := skipped || jsonb_build_object('line', r -> 'line', 'name', name, 'phone', number);
      when others then
        errors := errors || jsonb_build_object('line', r -> 'line', 'reason', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('imported', imported, 'skipped', skipped, 'errors', errors);
end;
$$;

revoke execute on function public.import_contacts(uuid, jsonb) from public, anon;
grant execute on function public.import_contacts(uuid, jsonb) to authenticated;
