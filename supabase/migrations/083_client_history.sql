-- 083: a client's history — past deals with no listing, "client since", deal clients kept in follow-up.
-- A past deal is a won deal on the client with no listing: what the client did (client_side: 'buyer' bought or
-- rented, 'seller' sold or let; null = buyer, as before) and the property in words. A client with a deal gets a
-- call every 90 days. "Client since" (created_at) can be set to a past date: the client no longer counts as new and
-- the temperature measures silence from that date. The import reads the date, the birthday and a past deal, and
-- fills them in for a client it already has (same phone). Names imported twice are halved.
-- Safe to run again.

alter table public.deals add column if not exists client_side text;
alter table public.deals drop constraint if exists deals_client_side_check;
alter table public.deals add constraint deals_client_side_check check (client_side is null or client_side in ('buyer', 'seller'));
alter table public.deals add column if not exists property_text text;
alter table public.deals drop constraint if exists deals_property_text_check;
alter table public.deals add constraint deals_property_text_check check (property_text is null or char_length(property_text) <= 200);

-- ---- follow-up: a client with a deal is called every 90 days (lost clients stay out)
create or replace function public.compute_follow_up(
  target_org uuid, target_client uuid, broker uuid, client_stage text, client_class text, assigned timestamptz
)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select case
    when broker is null or client_stage = 'lost' then null
    -- keep in touch after a deal (from now when nothing was logged yet)
    when client_stage = 'deal' then coalesce(last_contact.at, now()) + interval '90 days'
    when last_contact.at is null or last_contact.at < assigned then assigned + make_interval(hours => o.follow_up_first_hours)
    else last_contact.at + make_interval(days => case client_class
      when 'A' then o.follow_up_days_a when 'B' then o.follow_up_days_b else o.follow_up_days_c end)
  end
  from public.organizations o
  left join lateral (
    select max(a.occurred_at) as at
    from public.activities a
    where a.client_id = target_client and a.type <> 'note'
  ) last_contact on true
  where o.id = target_org;
$$;

revoke execute on function public.compute_follow_up(uuid, uuid, uuid, text, text, timestamptz) from public, anon, authenticated;

-- ---- a seller-side won deal makes the client a seller (or landlord) at "deal"
create or replace function public.deals_bump_seller_stage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner uuid;
  role text;
begin
  if new.status = 'lost' then
    return null;
  end if;
  if new.client_side = 'seller' and new.status = 'won' and new.client_id is not null then
    role := case new.kind when 'rent' then 'landlord' else 'seller' end;
    update public.clients set types = array_append(types, role)
    where id = new.client_id and not (role = any(types));
    perform public.bump_seller_stage(new.client_id, 'deal');
  end if;
  if new.property_id is null then
    return null;
  end if;
  select owner_client_id into owner from public.properties where id = new.property_id;
  if owner is not null then
    perform public.bump_seller_stage(owner, case
      when new.status = 'won' then 'deal'
      when new.stage in ('preliminary', 'notary') then 'preliminary'
      when new.stage = 'deposit' then 'deposit'
      when new.stage = 'offer' then 'offer'
      else 'viewings' end);
  end if;
  return null;
end;
$$;

revoke execute on function public.deals_bump_seller_stage() from public, anon, authenticated;

-- ---- the temperature: silence counts from the earlier of "assigned" and "client since"
create or replace function public.compute_client_temperature(target_client uuid)
returns table (
  temperature text, score int, reasons jsonb, last_open_at timestamptz, last_contact_at timestamptz,
  -- how quiet against the class's rhythm (2 = twice the rhythm), and a sign of interest in the last 7 days
  quiet_ratio numeric, engaged boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c record;
  cadence int;
  last_contact timestamptz;
  days_quiet int;
  ratio numeric;
  opens_48h int;
  opens_7d int;
  opens_14d int;
  opens_ever int;
  last_open timestamptz;
  taps_3d int;
  taps_7d int;
  last_tap text;
  seconds_7d int;
  photos_7d int;
  pos int;
  pos_7d int;
  neg int;
  unopened int;
  deal_stage text;
  s int := 50;
  strong boolean;
  r jsonb := '[]';
  temp text;
begin
  select cl.id, cl.stage, cl.client_class, cl.responsible_broker_id, cl.assigned_at, cl.created_at,
         o.follow_up_days_a, o.follow_up_days_b, o.follow_up_days_c
  into c
  from public.clients cl
  join public.organizations o on o.id = cl.organization_id
  where cl.id = target_client;
  if c.id is null or c.stage in ('deal', 'lost') or c.responsible_broker_id is null then
    return;
  end if;

  -- how long since the broker was last in touch, against the class's rhythm (A 2 / B 7 / C 30 days)
  cadence := greatest(1, case c.client_class when 'A' then c.follow_up_days_a when 'B' then c.follow_up_days_b else c.follow_up_days_c end);
  select max(a.occurred_at) into last_contact
  from public.activities a
  where a.client_id = target_client and a.type <> 'note';
  days_quiet := floor(extract(epoch from now() - coalesce(last_contact, least(c.assigned_at, c.created_at), c.created_at)) / 86400);
  ratio := days_quiet::numeric / cadence;

  -- the shared links
  select
    count(*) filter (where e.kind = 'open' and e.occurred_at > now() - interval '48 hours'),
    count(*) filter (where e.kind = 'open' and e.occurred_at > now() - interval '7 days'),
    count(*) filter (where e.kind = 'open' and e.occurred_at > now() - interval '14 days'),
    count(*) filter (where e.kind = 'open'),
    max(e.occurred_at) filter (where e.kind = 'open'),
    count(*) filter (where e.kind <> 'open' and e.occurred_at > now() - interval '3 days'),
    count(*) filter (where e.kind <> 'open' and e.occurred_at > now() - interval '7 days'),
    coalesce(sum(e.seconds) filter (where e.kind = 'open' and e.occurred_at > now() - interval '7 days'), 0),
    coalesce(max(e.photos) filter (where e.kind = 'open' and e.occurred_at > now() - interval '7 days'), 0)
  into opens_48h, opens_7d, opens_14d, opens_ever, last_open, taps_3d, taps_7d, seconds_7d, photos_7d
  from public.share_events e
  where e.client_id = target_client;
  select e.kind into last_tap
  from public.share_events e
  where e.client_id = target_client and e.kind <> 'open' and e.occurred_at > now() - interval '7 days'
  order by e.occurred_at desc
  limit 1;
  -- sent at least three days ago and never opened
  select count(*) into unopened
  from public.property_shares ps
  where ps.client_id = target_client and ps.revoked_at is null and ps.views = 0
    and ps.created_at < now() - interval '3 days' and ps.created_at > now() - interval '30 days';

  -- how the meetings went (the last 30 days)
  select count(*) filter (where a.outcome = 'positive'),
         count(*) filter (where a.outcome = 'positive' and a.occurred_at > now() - interval '7 days'),
         count(*) filter (where a.outcome = 'negative')
  into pos, pos_7d, neg
  from public.activities a
  where a.client_id = target_client and a.occurred_at > now() - interval '30 days';

  -- the furthest open deal
  select d.stage into deal_stage
  from public.deals d
  where d.client_id = target_client and d.status = 'open'
  order by array_position(array['viewing', 'offer', 'deposit', 'preliminary', 'notary'], d.stage) desc
  limit 1;

  -- ---- the score, and the reasons (the strongest first)
  if taps_7d > 0 then
    s := s + 30;
    r := r || jsonb_build_object('code', 'tapped', 'kind', last_tap);
  end if;
  if opens_48h >= 2 then
    s := s + 25;
    r := r || jsonb_build_object('code', 'opens', 'n', opens_48h, 'days', 2);
  elsif opens_7d >= 3 then
    s := s + 20;
    r := r || jsonb_build_object('code', 'opens', 'n', opens_7d, 'days', 7);
  elsif opens_7d >= 1 then
    s := s + 10;
    r := r || jsonb_build_object('code', 'opened', 'at', last_open);
  end if;
  if deal_stage in ('offer', 'deposit', 'preliminary', 'notary') then
    s := s + 25;
    r := r || jsonb_build_object('code', 'deal', 'stage', deal_stage);
  end if;
  if c.stage in ('negotiation', 'deposit') then
    s := s + 20;
    r := r || jsonb_build_object('code', 'stage', 'stage', c.stage);
  elsif c.stage = 'viewing' then
    s := s + 10;
  elsif c.stage = 'presentation' then
    s := s + 5;
  end if;
  if pos > 0 then
    s := s + 10 * least(pos, 2);
    r := r || jsonb_build_object('code', 'positive', 'n', pos);
  end if;
  if seconds_7d >= 120 or photos_7d >= 8 then
    s := s + 5;
    r := r || jsonb_build_object('code', 'long_look', 'minutes', round(seconds_7d / 60.0), 'photos', photos_7d);
  end if;
  if c.client_class = 'A' then
    s := s + 5;
  elsif c.client_class = 'C' then
    s := s - 5;
  end if;
  if ratio > 1 then
    s := s - case when ratio > 4 then 40 when ratio > 2 then 25 else 10 end;
    r := r || jsonb_build_object('code', 'quiet', 'days', days_quiet, 'cadence', cadence);
  end if;
  if neg > 0 then
    s := s - 10 * least(neg, 2);
    r := r || jsonb_build_object('code', 'negative', 'n', neg);
  end if;
  if unopened > 0 then
    s := s - 5 * least(unopened, 3);
    r := r || jsonb_build_object('code', 'unopened', 'n', unopened);
  end if;
  if opens_ever > 0 and opens_14d = 0 then
    s := s - 10;
    r := r || jsonb_build_object('code', 'stopped', 'at', last_open);
  end if;
  s := greatest(0, least(100, s));

  -- ---- the temperature
  -- 🔥 the client is moving now (a deal or a negotiation counts only while the broker keeps in touch —
  -- measured against A's rhythm, whatever the class, so that the class can follow without going round)
  strong := taps_3d > 0 or opens_48h >= 2
    or ((deal_stage in ('offer', 'deposit', 'preliminary', 'notary') or c.stage in ('negotiation', 'deposit'))
        and days_quiet <= 2 * greatest(1, c.follow_up_days_a));
  temp := case
    when strong or s >= 80 then 'hot'
    when ratio >= 3 and opens_14d = 0 and taps_7d = 0 then 'cold'
    when ratio > 1 or s < 40 then 'cooling'
    else 'warm'
  end;

  temperature := temp;
  score := s;
  reasons := r;
  last_open_at := greatest(last_open, (select max(ps.last_viewed_at) from public.property_shares ps where ps.client_id = target_client));
  last_contact_at := last_contact;
  quiet_ratio := ratio;
  engaged := opens_7d > 0 or taps_7d > 0 or pos_7d > 0;
  return next;
end;
$$;

revoke execute on function public.compute_client_temperature(uuid) from public, anon, authenticated;

-- ---- the yearly greeting says "the sale" to a client who sold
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
    left(case when d.client_side = 'seller' then 'Годишнина от продажбата: ' else 'Годишнина от покупката: ' end || c.full_name || ' (' || y.years || ' г.)', 200), 'message', c.id, d.property_id, today,
    'Здравейте, ' || split_part(btrim(c.full_name), ' ', 1) || '! Днес '
      || case when y.years = 1 then 'се навършва една година' else 'се навършват ' || y.years || ' години' end
      || case when d.client_side = 'seller' then ' от продажбата на Вашия имот' else ' от покупката на Вашия имот' end
      || coalesce(' в ' || nullif(concat_ws(', ', nb.name, st.settlement_type || ' ' || st.name), ''), '')
      || '. Честита годишнина! '
      || case when d.client_side is distinct from 'seller' and (g.info ->> 'growth')::numeric >= 0.01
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

drop trigger if exists clients_temperature on public.clients;
create trigger clients_temperature
  after insert or update of stage, client_class, responsible_broker_id, created_at on public.clients
  for each row execute function public.temperature_on_change();

-- ---- import: a day as the table gives it (YYYY-MM-DD), from 1990 up to today
create or replace function public.import_day(raw text)
returns date
language plpgsql
immutable
set search_path = public
as $$
declare
  d date;
begin
  if raw is null or raw !~ '^\d{4}-\d{2}-\d{2}$' then
    return null;
  end if;
  d := raw::date;
  return case when d between date '1990-01-01' and (now() at time zone 'Europe/Sofia')::date then d end;
exception
  when others then
    return null;
end;
$$;

revoke execute on function public.import_day(text) from public, anon, authenticated;

-- A past deal from the table: a notary day makes a won deal on the client (once per day), with no listing.
create or replace function public.import_past_deal(
  target_org uuid, target_client uuid, broker uuid, kinds text[], prelim date, notary date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if notary is null or exists (
    select 1 from public.deals d where d.client_id = target_client and d.status = 'won' and d.closed_on = notary
  ) then
    return;
  end if;
  insert into public.deals (organization_id, broker_id, created_by, client_id, kind, client_side, stage, status,
    commission, closed_on, preliminary_on, notary_on)
  values (target_org, broker, auth.uid(), target_client,
    case when kinds && array['buyer', 'seller', 'investor'] then 'sale' else 'rent' end,
    case when kinds && array['buyer', 'tenant', 'investor'] then 'buyer' else 'seller' end,
    'notary', 'won', 0, notary, case when prelim <= notary then prelim end, notary);
end;
$$;

revoke execute on function public.import_past_deal(uuid, uuid, uuid, text[], date, date) from public, anon, authenticated;

-- Clients: rows of {line, full_name, phone, email, types, client_class, notes, broker_id,
-- since, birth_day, birth_month, preliminary_on, notary_on}.
-- A phone already in the agency: the row fills that client's date, birthday and past deal (or is skipped).
create or replace function public.import_clients(target_org uuid, rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb;
  new_id uuid;
  old_id uuid;
  old_broker uuid;
  broker uuid;
  name text;
  kinds text[];
  cls text;
  since date;
  prelim date;
  notary date;
  bday int;
  bmonth int;
  imported int := 0;
  updated int := 0;
  skipped jsonb := '[]'::jsonb;
  errors jsonb := '[]'::jsonb;
  per_broker jsonb := '{}'::jsonb;
begin
  if not public.is_org_member(target_org) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform set_config('brixa.importing', 'on', true);
  for r in select value from jsonb_array_elements(coalesce(rows, '[]'::jsonb)) limit 500 loop
    name := left(btrim(coalesce(r ->> 'full_name', '')), 120);
    kinds := array(
      select distinct k from jsonb_array_elements_text(coalesce(r -> 'types', '[]'::jsonb)) k
      where k in ('buyer', 'seller', 'tenant', 'landlord', 'investor')
    );
    cls := case when r ->> 'client_class' in ('A', 'B', 'C') then r ->> 'client_class' else 'C' end;
    since := public.import_day(r ->> 'since');
    prelim := public.import_day(r ->> 'preliminary_on');
    notary := public.import_day(r ->> 'notary_on');
    bday := case when coalesce(r ->> 'birth_day', '') ~ '^\d{1,2}$' then (r ->> 'birth_day')::int end;
    bmonth := case when coalesce(r ->> 'birth_month', '') ~ '^\d{1,2}$' then (r ->> 'birth_month')::int end;
    if bday is null or bmonth is null or bday not between 1 and 31 or bmonth not between 1 and 12 then
      bday := null;
      bmonth := null;
    end if;
    if char_length(name) < 2 then
      errors := errors || jsonb_build_object('line', r -> 'line', 'reason', 'name');
      continue;
    end if;
    if cardinality(kinds) = 0 then
      errors := errors || jsonb_build_object('line', r -> 'line', 'reason', 'type');
      continue;
    end if;
    broker := public.import_broker(target_org, nullif(r ->> 'broker_id', '')::uuid);
    begin
      insert into public.clients (organization_id, responsible_broker_id, created_by, full_name, phone, email, types,
        client_class, stage, notes, created_at, birth_day, birth_month)
      values (
        target_org, broker, auth.uid(), name,
        left(nullif(btrim(coalesce(r ->> 'phone', '')), ''), 40),
        left(nullif(btrim(coalesce(r ->> 'email', '')), ''), 200),
        kinds, cls, 'called',
        left(nullif(btrim(coalesce(r ->> 'notes', '')), ''), 5000),
        coalesce((since + time '12:00') at time zone 'Europe/Sofia', now()),
        bday, bmonth
      )
      returning id into new_id;
      update public.clients set follow_up_at = public.import_follow_up(target_org, cls) where id = new_id;
      perform public.import_past_deal(target_org, new_id, broker, kinds, prelim, notary);
      imported := imported + 1;
      per_broker := jsonb_set(per_broker, array[broker::text], to_jsonb(coalesce((per_broker ->> broker::text)::int, 0) + 1));
    exception
      when unique_violation then
        old_id := null;
        if since is not null or bmonth is not null or notary is not null then
          select c.id, c.responsible_broker_id into old_id, old_broker
          from public.clients c
          where c.organization_id = target_org
            and c.phone_normalized = public.normalize_phone(r ->> 'phone')
          limit 1;
        end if;
        if old_id is null then
          skipped := skipped || jsonb_build_object('line', r -> 'line', 'name', name, 'phone', r ->> 'phone');
        else
          begin
            update public.clients set
              created_at = case
                when since is not null and since < (created_at at time zone 'Europe/Sofia')::date
                then (since + time '12:00') at time zone 'Europe/Sofia' else created_at end,
              birth_day = case when birth_month is null then bday else birth_day end,
              birth_month = case when birth_month is null then bmonth else birth_month end
            where id = old_id;
            perform public.import_past_deal(target_org, old_id, coalesce(old_broker, broker), kinds, prelim, notary);
            updated := updated + 1;
          exception
            when others then
              errors := errors || jsonb_build_object('line', r -> 'line', 'reason', sqlerrm);
          end;
        end if;
      when others then
        errors := errors || jsonb_build_object('line', r -> 'line', 'reason', sqlerrm);
    end;
  end loop;
  perform public.import_tell(target_org, per_broker, 'clients');
  return jsonb_build_object('imported', imported, 'updated', updated, 'skipped', skipped, 'errors', errors);
end;
$$;

revoke execute on function public.import_clients(uuid, jsonb) from public, anon;
grant execute on function public.import_clients(uuid, jsonb) to authenticated;

-- ---- names imported twice ("Мария Иванова Мария Иванова") → once; each half has two words at least
update public.clients
set full_name = left(full_name, (char_length(full_name) - 1) / 2)
where char_length(full_name) >= 5
  and char_length(full_name) % 2 = 1
  and substr(full_name, (char_length(full_name) + 1) / 2, 1) = ' '
  and position(' ' in left(full_name, (char_length(full_name) - 1) / 2)) > 0
  and left(full_name, (char_length(full_name) - 1) / 2) = right(full_name, (char_length(full_name) - 1) / 2);

-- ---- clients already at "deal" come back into follow-up
update public.clients
set follow_up_at = public.follow_up_due(id), follow_up_notified_at = null
where stage = 'deal' and responsible_broker_id is not null;
