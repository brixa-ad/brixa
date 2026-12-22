-- 081: sellers' own stages.
-- Sellers and landlords get their road: contact → meeting at the property → valuation → contract → exclusive
-- contract → listed → viewings → offer → deposit → preliminary contract → deal (or lost), in `seller_stage`.
-- The old `stage` stays the working stage that follow-ups, call reasons and programs read: for a client who only
-- sells it follows the seller stage. The seller stage moves forward by itself — a listing of theirs makes it
-- "listed", a deal on their listing moves it with the deal — and never back.
-- Safe to run again.

alter table public.clients add column if not exists seller_stage text;
alter table public.clients drop constraint if exists clients_seller_stage_check;
alter table public.clients add constraint clients_seller_stage_check check (seller_stage in (
  'new_contact', 'called', 'meeting', 'valuation', 'signed', 'exclusive', 'listed',
  'viewings', 'offer', 'deposit', 'preliminary', 'deal', 'lost'
));

-- A seller only (no buyer, tenant or investor in them).
create or replace function public.is_offering_only(client_types text[])
returns boolean
language sql
immutable
as $$
  select client_types && array['seller', 'landlord'] and not client_types && array['buyer', 'tenant', 'investor'];
$$;

-- The working stage a seller stage counts as (what follow-ups, call reasons and programs read).
create or replace function public.stage_of_seller_stage(s text)
returns text
language sql
immutable
as $$
  select case s
    when 'new_contact' then 'new_contact'
    when 'called' then 'called'
    when 'meeting' then 'presentation'
    when 'valuation' then 'presentation'
    when 'offer' then 'negotiation'
    when 'deposit' then 'deposit'
    when 'preliminary' then 'deposit'
    when 'deal' then 'deal'
    when 'lost' then 'lost'
    else 'viewing' end;
$$;

-- A first seller stage from the old one (for sellers who had none).
create or replace function public.seller_stage_of_stage(s text)
returns text
language sql
immutable
as $$
  select case s
    when 'called' then 'called'
    when 'correspondence' then 'called'
    when 'presentation' then 'meeting'
    when 'viewing' then 'viewings'
    when 'negotiation' then 'offer'
    when 'deposit' then 'deposit'
    when 'deal' then 'deal'
    when 'lost' then 'lost'
    else 'new_contact' end;
$$;

-- Forward only: a client already further (or at the deal) stays; one who was lost comes back.
create or replace function public.bump_seller_stage(target_client uuid, to_stage text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.clients set seller_stage = to_stage
  where id = target_client
    and coalesce(array_position(array['new_contact', 'called', 'meeting', 'valuation', 'signed', 'exclusive',
      'listed', 'viewings', 'offer', 'deposit', 'preliminary', 'deal'], seller_stage), 0)
      < array_position(array['new_contact', 'called', 'meeting', 'valuation', 'signed', 'exclusive',
      'listed', 'viewings', 'offer', 'deposit', 'preliminary', 'deal'], to_stage);
$$;
revoke execute on function public.bump_seller_stage(uuid, text) from public, anon, authenticated;

-- Every seller or landlord has a seller stage.
create or replace function public.clients_fill_seller_stage()
returns trigger
language plpgsql
as $$
begin
  if new.seller_stage is null and new.types && array['seller', 'landlord'] then
    new.seller_stage := public.seller_stage_of_stage(new.stage);
  end if;
  return new;
end;
$$;
drop trigger if exists clients_fill_seller_stage on public.clients;
create trigger clients_fill_seller_stage
  before insert or update on public.clients
  for each row execute function public.clients_fill_seller_stage();

-- For a client who only sells, the working stage follows the seller stage — by a real update, so the
-- follow-up and temperature triggers see the change (a deal or lost seller is no longer chased).
create or replace function public.clients_follow_seller_stage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  working text := public.stage_of_seller_stage(new.seller_stage);
begin
  if public.is_offering_only(new.types) and new.stage is distinct from working then
    update public.clients set stage = working where id = new.id;
  end if;
  return null;
end;
$$;
drop trigger if exists clients_follow_seller_stage on public.clients;
create trigger clients_follow_seller_stage
  after insert or update on public.clients
  for each row when (new.seller_stage is not null)
  execute function public.clients_follow_seller_stage();

-- A listing of theirs, on the market → "listed".
create or replace function public.properties_bump_seller_stage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.owner_client_id is not null and new.status in ('active', 'reserved') then
    perform public.bump_seller_stage(new.owner_client_id, 'listed');
  end if;
  return null;
end;
$$;
drop trigger if exists properties_bump_seller_stage on public.properties;
create trigger properties_bump_seller_stage
  after insert or update of owner_client_id, status on public.properties
  for each row execute function public.properties_bump_seller_stage();

-- A deal on their listing moves the seller with it.
create or replace function public.deals_bump_seller_stage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner uuid;
begin
  if new.status = 'lost' or new.property_id is null then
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
drop trigger if exists deals_bump_seller_stage on public.deals;
create trigger deals_bump_seller_stage
  after insert or update on public.deals
  for each row execute function public.deals_bump_seller_stage();

-- The sellers there are now: a first seller stage from the old one, then their listings and deals.
update public.clients set seller_stage = public.seller_stage_of_stage(stage)
where seller_stage is null and types && array['seller', 'landlord'];

select public.bump_seller_stage(p.owner_client_id, 'listed')
from public.properties p
where p.owner_client_id is not null and p.status in ('active', 'reserved');

select public.bump_seller_stage(p.owner_client_id, case
  when d.status = 'won' then 'deal'
  when d.stage in ('preliminary', 'notary') then 'preliminary'
  when d.stage = 'deposit' then 'deposit'
  when d.stage = 'offer' then 'offer'
  else 'viewings' end)
from public.deals d
join public.properties p on p.id = d.property_id
where d.status <> 'lost' and p.owner_client_id is not null;
