-- =====================================================================
-- BRIXA — migration 078: the phone book
--   • everybody the broker knows, with a name and a phone — a person here
--     isn't a client: no follow-up, no reminders, nothing in the statistics;
--   • each one may get a kind (owner, builder, craftsman…), and with one tap
--     becomes a client (or stays just a contact);
--   • as much about them as the broker knows: a second phone, Facebook,
--     Instagram, TikTok, LinkedIn, the birthday and the name day, the company,
--     the family, the interests; the clients and the colleagues get their
--     social networks, too;
--   • one list for looking a person up: the contacts, the clients and the
--     colleagues, by name, phone or a word in what's written about them;
--   • who celebrates in the next days; a contact's birthday is a task in the
--     morning, as a client's is;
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
  -- another number, and the one with Viber and WhatsApp when it isn't the first
  phone2 text check (phone2 is null or char_length(phone2) <= 40),
  chat_phone text check (chat_phone is null or char_length(chat_phone) <= 40),
  email text check (email is null or char_length(email) <= 200),
  -- {facebook, instagram, tiktok, linkedin}: links
  socials jsonb not null default '{}'::jsonb check (jsonb_typeof(socials) = 'object' and pg_column_size(socials) < 4000),
  category text check (category in ('owner', 'builder', 'craftsman', 'lawyer', 'bank', 'service', 'friend', 'other')),
  birth_day smallint check (birth_day between 1 and 31),
  birth_month smallint check (birth_month between 1 and 12),
  birth_year smallint check (birth_year between 1900 and 2100),
  -- only when it isn't the one the first name says
  name_day smallint check (name_day between 1 and 31),
  name_month smallint check (name_month between 1 and 12),
  company text check (company is null or char_length(company) <= 120),
  job text check (job is null or char_length(job) <= 120),
  address text check (address is null or char_length(address) <= 200),
  family text check (family is null or char_length(family) <= 500),
  interests text check (interests is null or char_length(interests) <= 500),
  met text check (met is null or char_length(met) <= 300),
  notes text check (notes is null or char_length(notes) <= 2000),
  -- the client they became (the client deleted: a contact again)
  client_id uuid references public.clients (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint phonebook_birthday_whole check ((birth_day is null) = (birth_month is null) and (birth_year is null or birth_day is not null)),
  constraint phonebook_name_day_whole check ((name_day is null) = (name_month is null))
);

-- the clients' and the colleagues' social networks
alter table public.clients
  add column if not exists socials jsonb not null default '{}'::jsonb
    check (jsonb_typeof(socials) = 'object' and pg_column_size(socials) < 4000);
alter table public.partners
  add column if not exists socials jsonb not null default '{}'::jsonb
    check (jsonb_typeof(socials) = 'object' and pg_column_size(socials) < 4000);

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
-- a client (or a colleague) is here once, as that. (`about`: what a search looks into.)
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
           'types', null, 'client_class', null)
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
         jsonb_build_object('phone', c.phone, 'email', c.email, 'socials', c.socials, 'types', c.types, 'client_class', c.client_class)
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

-- The list, by name. `kind`: all, none (a contact with no kind yet), clients, partners, or one of the
-- kinds. Returns {total, counts: {kind: n}, rows: [...]}.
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
  found as (
    select pe.*
    from public.phone_people(target_org) pe, asked a
    where case
      when a.number is not null then
        pe.phone_normalized like '%' || a.number || '%'
        or public.normalize_phone(pe.card ->> 'phone2') like '%' || a.number || '%'
        or public.normalize_phone(pe.card ->> 'chat_phone') like '%' || a.number || '%'
        or regexp_replace(pe.about, '\D', '', 'g') like '%' || a.number || '%'
      else not exists (select 1 from unnest(a.words) w where lower(pe.about) not like '%' || w || '%')
    end
  ),
  shown as (
    select f.* from found f where kind = 'all' or f.shelf = kind
  )
  select jsonb_build_object(
    'total', (select count(*) from shown),
    'counts', (select coalesce(jsonb_object_agg(g.shelf, g.n), '{}'::jsonb) from (select f.shelf, count(*) as n from found f group by f.shelf) g),
    'rows', (
      select coalesce(jsonb_agg(r.card || jsonb_build_object(
        'source', r.source, 'id', r.id, 'full_name', r.full_name,
        'birth_day', r.birth_day, 'birth_month', r.birth_month, 'birth_year', r.birth_year, 'name_day', r.name_day, 'name_month', r.name_month
      ) order by lower(r.full_name), r.id), '[]'::jsonb)
      from (select s.* from shown s order by lower(s.full_name), s.id limit least(greatest(coalesce(page_size, 100), 1), 3000)) r
    )
  );
$$;

revoke execute on function public.phone_directory(uuid, text, text, integer) from public, anon;
grant execute on function public.phone_directory(uuid, text, text, integer) to authenticated;

-- Who celebrates on the days asked about: [{day: "2026-12-25", names: ["христо", …]}] — the names come from
-- BRIXA's calendar of name days. A name day written on the contact goes before the calendar's.
create or replace function public.celebrations(target_org uuid, days jsonb)
returns jsonb
language sql
stable
set search_path = public
as $$
  with asked as (
    select (x ->> 'day')::date as day, coalesce(x -> 'names', '[]'::jsonb) as names
    from jsonb_array_elements(coalesce(days, '[]'::jsonb)) x
    limit 31
  ),
  people as (
    select * from public.phone_people(target_org)
  ),
  found as (
    select a.day, 'birthday'::text as reason, extract(year from a.day)::int - pe.birth_year as age, pe.*
    from asked a
    join people pe on pe.birth_month = extract(month from a.day)
      and (pe.birth_day = extract(day from a.day)
        -- 29 February is kept on the 28th in other years
        or (pe.birth_day = 29 and pe.birth_month = 2 and extract(day from a.day) = 28 and extract(month from a.day + 1) = 3))
    union all
    select a.day, 'nameday', null, pe.*
    from asked a
    join people pe on case
      when pe.name_day is not null then pe.name_day = extract(day from a.day) and pe.name_month = extract(month from a.day)
      else a.names ? lower(split_part(btrim(pe.full_name), ' ', 1))
    end
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'day', f.day, 'reason', f.reason, 'age', f.age, 'source', f.source, 'id', f.id, 'full_name', f.full_name,
    'phone', f.card ->> 'phone', 'chat_phone', f.card ->> 'chat_phone', 'email', f.card ->> 'email', 'socials', f.card -> 'socials'
  ) order by f.day, f.reason, lower(f.full_name), f.id), '[]'::jsonb)
  from (select * from found order by day, reason, lower(full_name), id limit 300) f;
$$;

revoke execute on function public.celebrations(uuid, jsonb) from public, anon;
grant execute on function public.celebrations(uuid, jsonb) to authenticated;

-- A contact becomes a client: a new one with their name, phone, e-mail and note (class C, a new contact to
-- call), or the client already there with that phone (what they don't have is filled in). The birthday and the
-- social networks go along; the rest of what's known is written in the note. The rows go by the same rules
-- as everywhere (RLS).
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
                                socials, birth_day, birth_month)
    values (b.organization_id, auth.uid(), auth.uid(), b.full_name, coalesce(b.phone, b.chat_phone, b.phone2), b.email, array[client_type], 'C', 'new_contact',
            left(nullif(known, ''), 5000), b.socials, b.birth_day, b.birth_month)
    returning id into found_id;
  elsif b.email is not null or b.birth_day is not null or b.socials <> '{}'::jsonb then
    update public.clients c
    set email = coalesce(c.email, b.email),
        socials = b.socials || c.socials,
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

-- Many contacts: rows of {line, full_name, phone, phone2, email, notes, category, company, job, socials, birth_day,
-- birth_month, birth_year}. Someone already in the phone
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
      insert into public.phonebook (organization_id, created_by, full_name, phone, email, category, notes,
                                    phone2, company, job, socials, birth_day, birth_month, birth_year)
      values (
        target_org, auth.uid(), name, number, mail,
        case when r ->> 'category' in ('owner', 'builder', 'craftsman', 'lawyer', 'bank', 'service', 'friend', 'other') then r ->> 'category' end,
        left(nullif(btrim(coalesce(r ->> 'notes', '')), ''), 2000),
        left(nullif(btrim(coalesce(r ->> 'phone2', '')), ''), 40),
        left(nullif(btrim(coalesce(r ->> 'company', '')), ''), 120),
        left(nullif(btrim(coalesce(r ->> 'job', '')), ''), 120),
        case when jsonb_typeof(r -> 'socials') = 'object' then r -> 'socials' else '{}'::jsonb end,
        nullif(r ->> 'birth_day', '')::smallint, nullif(r ->> 'birth_month', '')::smallint, nullif(r ->> 'birth_year', '')::smallint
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

-- Every morning's birthdays (030), now the phone book's, too.
create or replace function public.create_greeting_tasks(at_time timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  local_now timestamp := at_time at time zone 'Europe/Sofia';
  today date := local_now::date;
  m int := extract(month from today);
  dd int := extract(day from today);
  -- 29 February birthdays and anniversaries are kept on the 28th in other years
  leap_late boolean := m = 2 and dd = 28 and extract(day from (make_date(extract(year from today)::int, 3, 1) - 1)) = 28;
  made integer := 0;
  n integer;
begin
  if local_now::time < time '06:00' then return 0; end if;
  insert into public.greeting_runs (day) values (today) on conflict do nothing;
  if not found then return 0; end if;

  insert into public.tasks (organization_id, assigned_to, created_by, title, type, client_id, due_date, description, occasion)
  select c.organization_id, c.responsible_broker_id, c.responsible_broker_id,
    left('Рожден ден: ' || c.full_name, 200), 'message', c.id, today,
    'Здравейте, ' || split_part(btrim(c.full_name), ' ', 1) || '! Честит рожден ден! Бъдете здрави и нека новата година Ви донесе много щастие! '
      || public.person_name(c.responsible_broker_id),
    'birthday'
  from public.clients c
  join public.organization_members mem on mem.organization_id = c.organization_id and mem.profile_id = c.responsible_broker_id
  where c.birth_month = m and (c.birth_day = dd or (leap_late and c.birth_day = 29))
  on conflict (client_id, occasion, due_date) where occasion is not null do nothing;
  get diagnostics n = row_count;
  made := made + n;

  -- the phone book's people (who aren't clients): the phone in the title, so the task has its buttons
  insert into public.tasks (organization_id, assigned_to, created_by, title, type, due_date, description, occasion)
  select b.organization_id, b.created_by, b.created_by,
    left('Рожден ден: ' || b.full_name || coalesce(' (' || (extract(year from today)::int - b.birth_year) || ' г.)', ''), 150)
      || coalesce(' · ' || b.phone, ''), 'message', today,
    'Здравейте, ' || split_part(btrim(b.full_name), ' ', 1) || '! Честит рожден ден! Бъдете здрави и нека новата година Ви донесе много щастие! '
      || public.person_name(b.created_by),
    'birthday'
  from public.phonebook b
  join public.organization_members mem on mem.organization_id = b.organization_id and mem.profile_id = b.created_by
  where b.birth_month = m and (b.birth_day = dd or (leap_late and b.birth_day = 29))
    and not exists (
      select 1 from public.clients c
      where c.organization_id = b.organization_id and (c.id = b.client_id or c.phone_normalized = b.phone_normalized)
        and c.birth_month = b.birth_month and c.birth_day = b.birth_day
    );
  get diagnostics n = row_count;
  made := made + n;

  insert into public.tasks (organization_id, assigned_to, created_by, title, type, client_id, property_id, due_date, description, occasion, anniversary_of)
  select d.organization_id, d.broker_id, d.broker_id,
    left('Годишнина от покупката: ' || c.full_name || ' (' || y.years || ' г.)', 200), 'message', c.id, d.property_id, today,
    'Здравейте, ' || split_part(btrim(c.full_name), ' ', 1) || '! Днес '
      || case when y.years = 1 then 'се навършва една година' else 'се навършват ' || y.years || ' години' end
      || ' от покупката на Вашия имот'
      || coalesce(' в ' || nullif(concat_ws(', ', nb.name, st.settlement_type || ' ' || st.name), ''), '')
      || '. Честита годишнина! '
      || case when (g.info ->> 'growth')::numeric >= 0.01
           then 'По нашите пазарни данни стойността му е нараснала с около ' || round((g.info ->> 'growth')::numeric * 100) || '%. '
           else '' end
      || 'Благодаря Ви за доверието — ако мога да помогна с нещо, аз съм насреща. '
      || public.person_name(d.broker_id),
    'anniversary', d.id
  from public.deals d
  join public.clients c on c.id = d.client_id
  join public.organization_members mem on mem.organization_id = d.organization_id and mem.profile_id = d.broker_id
  left join public.properties pr on pr.id = d.property_id
  left join public.geo_settlements st on st.id = pr.settlement_id
  left join public.geo_neighborhoods nb on nb.id = pr.neighborhood_id
  cross join lateral (select (extract(year from today) - extract(year from d.closed_on))::int as years) y
  cross join lateral (select public.purchase_growth(d.id) as info) g
  where d.status = 'won' and d.kind = 'sale' and d.closed_on < today
    and extract(month from d.closed_on) = m
    and (extract(day from d.closed_on) = dd or (leap_late and extract(day from d.closed_on) = 29))
    and y.years >= 1
  on conflict (client_id, occasion, due_date) where occasion is not null do nothing;
  get diagnostics n = row_count;
  made := made + n;

  return made;
end;
$$;

revoke execute on function public.create_greeting_tasks(timestamptz) from public, anon, authenticated;
