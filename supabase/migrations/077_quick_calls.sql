-- =====================================================================
-- BRIXA — migration 077: "+1 call"
--   • calls with nobody from the client list (cold ones) are counted with
--     one tap: for the day's goal, the statistics and the plan.
--   • they bring no points: the ranking, the levels and the streak count
--     the calls written down with a client or a note, as before.
-- Run once in Supabase → SQL Editor → New query → Run (after 076).
-- Safe to run twice.
-- =====================================================================

alter table public.activities add column if not exists quick boolean not null default false;
alter table public.activities drop constraint if exists activities_quick_call;
alter table public.activities add constraint activities_quick_call check (
  not quick or (type = 'call' and client_id is null and property_id is null and task_id is null and note is null)
);

-- The ranking: a quick call is among the calls, not among the points
create or replace function public.leaderboard(target_org uuid, period text default 'month', ref_day date default null)
returns table (
  profile_id uuid,
  full_name text,
  email text,
  avatar_path text,
  commission numeric,
  deals integer,
  listings integer,
  exclusives integer,
  viewings integer,
  meetings integer,
  calls integer,
  new_clients integer,
  points integer
)
language sql
stable
security definer
set search_path = public
as $$
  with span as (
    select
      case when period = 'all' then date '2000-01-01' else date_trunc(unit, day::timestamp)::date end as from_day,
      case when period = 'all' then date '3000-01-01'
        else (date_trunc(unit, day::timestamp) + ('1 ' || unit)::interval)::date end as to_day
    from (
      select
        case when period = 'year' then 'year' else 'month' end as unit,
        coalesce(ref_day, public.sofia_today()) as day
    ) p
  ),
  bounds as (
    select from_day, to_day,
      from_day::timestamp at time zone 'Europe/Sofia' as from_ts,
      to_day::timestamp at time zone 'Europe/Sofia' as to_ts
    from span
  ),
  won as (
    select d.broker_id as pid, sum(d.net_commission) as total, count(*)::int as n,
      sum(case when d.double_sided then o.points_deal_double else o.points_deal end)::int as dp
    from public.deals d, bounds b, public.organizations o
    where d.organization_id = target_org and o.id = target_org and d.status = 'won' and d.confirmed_at is not null
      and d.closed_on >= b.from_day and d.closed_on < b.to_day
    group by d.broker_id
  ),
  listed as (
    select p.responsible_broker_id as pid, count(*)::int as n,
      (count(*) filter (where p.exclusive_contract))::int as x
    from public.properties p, bounds b
    where p.organization_id = target_org and p.operation_type in ('sale', 'rent')
      and p.created_at >= b.from_ts and p.created_at < b.to_ts
    group by p.responsible_broker_id
  ),
  acts as (
    select a.profile_id as pid,
      (count(*) filter (where a.type = 'viewing'))::int as v,
      (count(*) filter (where a.type = 'meeting'))::int as m,
      (count(*) filter (where a.type = 'call'))::int as c,
      -- a quick "+1" is counted but brings no points
      (count(*) filter (where a.type = 'call' and not a.quick))::int as pc
    from public.activities a, bounds b
    where a.organization_id = target_org and a.occurred_at >= b.from_ts and a.occurred_at < b.to_ts
    group by a.profile_id
  ),
  signed as (
    select c.responsible_broker_id as pid, count(*)::int as n
    from public.clients c, bounds b
    where c.organization_id = target_org and c.created_at >= b.from_ts and c.created_at < b.to_ts
    group by c.responsible_broker_id
  ),
  ranked as (
    select
      m.profile_id, pr.full_name, pr.email, pr.avatar_path,
      coalesce(won.total, 0) as commission,
      coalesce(won.n, 0) as deals,
      coalesce(listed.n, 0) as listings,
      coalesce(listed.x, 0) as exclusives,
      coalesce(acts.v, 0) as viewings,
      coalesce(acts.m, 0) as meetings,
      coalesce(acts.c, 0) as calls,
      coalesce(acts.pc, 0) as point_calls,
      coalesce(signed.n, 0) as new_clients,
      coalesce(won.dp, 0) as deal_points
    from public.organization_members m
    join public.profiles pr on pr.id = m.profile_id
    left join won on won.pid = m.profile_id
    left join listed on listed.pid = m.profile_id
    left join acts on acts.pid = m.profile_id
    left join signed on signed.pid = m.profile_id
    where m.organization_id = target_org and public.is_org_member(target_org)
  )
  select r.profile_id, r.full_name, r.email, r.avatar_path, r.commission, r.deals, r.listings,
    r.exclusives, r.viewings, r.meetings, r.calls, r.new_clients,
    (r.deal_points + r.listings * o.points_listing + r.exclusives * o.points_exclusive + r.viewings * o.points_viewing
      + r.meetings * o.points_meeting + r.new_clients * o.points_client + r.point_calls * o.points_call)::int as points
  from ranked r
  join public.organizations o on o.id = target_org
  order by r.commission desc, points desc, r.full_name;
$$;

-- The points day by day (the streaks): the same
create or replace function public.daily_points(target_org uuid, since date)
returns table (profile_id uuid, day date, points integer)
language sql
stable
security definer
set search_path = public
as $$
  with o as (
    select * from public.organizations where id = target_org
  ),
  start as (
    select since::timestamp at time zone 'Europe/Sofia' as ts
  ),
  earned as (
    select d.broker_id as pid, d.closed_on as day,
      case when d.double_sided then o.points_deal_double else o.points_deal end as pts
    from public.deals d, o
    where d.organization_id = target_org and d.status = 'won' and d.confirmed_at is not null and d.closed_on >= since
    union all
    select p.responsible_broker_id, (p.created_at at time zone 'Europe/Sofia')::date,
      o.points_listing + case when p.exclusive_contract then o.points_exclusive else 0 end
    from public.properties p, o, start
    where p.organization_id = target_org and p.operation_type in ('sale', 'rent') and p.created_at >= start.ts
    union all
    select a.profile_id, (a.occurred_at at time zone 'Europe/Sofia')::date,
      case a.type when 'viewing' then o.points_viewing when 'meeting' then o.points_meeting else o.points_call end
    from public.activities a, o, start
    where a.organization_id = target_org and a.type in ('viewing', 'meeting', 'call') and not a.quick and a.occurred_at >= start.ts
    union all
    select c.responsible_broker_id, (c.created_at at time zone 'Europe/Sofia')::date, o.points_client
    from public.clients c, o, start
    where c.organization_id = target_org and c.created_at >= start.ts
  )
  select e.pid, e.day, sum(e.pts)::int
  from earned e
  join public.organization_members m on m.organization_id = target_org and m.profile_id = e.pid
  where public.is_org_member(target_org)
  group by e.pid, e.day
  order by e.pid, e.day;
$$;
