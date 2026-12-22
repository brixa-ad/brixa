-- 080: open houses in the Google Calendar feed.
-- Next to my tasks and my deals' steps, the open houses I host come too, from their start to their end
-- (a cancelled one drops out of Google at its next refresh). The feed gets one more column, `until`,
-- so the function is made anew; safe to run again.

drop function if exists public.calendar_feed(uuid);

-- What the feed shows: my tasks, my deals' steps and the open houses I host, a month back to half a year ahead.
create function public.calendar_feed(feed_token uuid)
returns table (uid text, kind text, title text, day date, at time, until time, detail text, link text, done boolean)
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select profile_id from public.calendar_feeds where token = feed_token
  ),
  window_days as (
    select public.sofia_today() - 31 as from_day, public.sofia_today() + 186 as to_day
  )
  select 'task-' || t.id, 'task', t.title, t.due_date, t.due_time, null::time,
    coalesce((select full_name from public.clients c where c.id = t.client_id), ''),
    '/tasks/' || t.id, t.status = 'done'
  from public.tasks t, me, window_days w
  where t.assigned_to = me.profile_id and t.due_date between w.from_day and w.to_day
  union all
  select 'deal-' || d.id || '-' || s.stage, s.stage || ':' || d.kind,
    coalesce((select title from public.properties p where p.id = d.property_id),
             (select full_name from public.clients c where c.id = d.client_id), ''),
    s.day, s.at, null::time, '', '/deals/' || d.id, d.status <> 'open'
  from public.deals d
  cross join me
  cross join window_days w
  cross join lateral (values
    ('viewing', d.viewing_on, d.viewing_time), ('offer', d.offer_on, d.offer_time),
    ('deposit', d.deposit_on, d.deposit_time), ('preliminary', d.preliminary_on, d.preliminary_time),
    ('notary', d.notary_on, d.notary_time)
  ) as s (stage, day, at)
  where d.broker_id = me.profile_id and d.status <> 'lost'
    and s.day between w.from_day and w.to_day
  union all
  select 'open-house-' || o.id, 'open_house',
    coalesce((select title from public.properties p where p.id = o.property_id), ''),
    o.day, o.starts_at, o.ends_at, coalesce(o.note, ''), '/open-houses/' || o.id, false
  from public.open_houses o, me, window_days w
  where o.host_id = me.profile_id and o.cancelled_at is null
    and o.day between w.from_day and w.to_day;
$$;

revoke execute on function public.calendar_feed(uuid) from public;
-- Google's servers fetch the feed without signing in; the token is the key.
grant execute on function public.calendar_feed(uuid) to anon, authenticated;
