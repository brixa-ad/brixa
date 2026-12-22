-- 084: a contact can be a company: its ЕИК, and who represents it (name, ЕГН, phone).
-- Only the contact's own broker sees them (the phone book is personal). Safe to run again.

alter table public.phonebook add column if not exists eik text;
alter table public.phonebook drop constraint if exists phonebook_eik_check;
alter table public.phonebook add constraint phonebook_eik_check check (eik is null or eik ~ '^[0-9]{9}([0-9]{4})?$');
alter table public.phonebook add column if not exists rep_name text;
alter table public.phonebook drop constraint if exists phonebook_rep_name_check;
alter table public.phonebook add constraint phonebook_rep_name_check check (rep_name is null or char_length(rep_name) <= 120);
alter table public.phonebook add column if not exists rep_egn text;
alter table public.phonebook drop constraint if exists phonebook_rep_egn_check;
alter table public.phonebook add constraint phonebook_rep_egn_check check (rep_egn is null or rep_egn ~ '^[0-9]{10}$');
alter table public.phonebook add column if not exists rep_phone text;
alter table public.phonebook drop constraint if exists phonebook_rep_phone_check;
alter table public.phonebook add constraint phonebook_rep_phone_check check (rep_phone is null or char_length(rep_phone) <= 40);

-- the card carries them (found by ЕИК, the representative's name or phone, too)
create or replace function public.phone_people(target_org uuid)
returns table (source text, id uuid, full_name text, phone_normalized text, shelf text, about text,
               birth_day smallint, birth_month smallint, birth_year smallint, name_day smallint, name_month smallint, card jsonb)
language sql
stable
set search_path = public
as $$
  select 'contact'::text, b.id, b.full_name, b.phone_normalized, coalesce(b.category, 'none'),
         concat_ws(' ', b.full_name, b.phone, b.phone2, b.chat_phone, b.email, b.company, b.job, b.address, b.family, b.interests, b.met, b.notes, b.eik, b.rep_name, b.rep_phone),
         b.birth_day, b.birth_month, b.birth_year, b.name_day, b.name_month,
         jsonb_build_object(
           'phone', b.phone, 'phone2', b.phone2, 'chat_phone', b.chat_phone, 'email', b.email, 'socials', b.socials, 'category', b.category,
           'company', b.company, 'job', b.job, 'address', b.address, 'family', b.family, 'interests', b.interests, 'met', b.met, 'notes', b.notes,
           'eik', b.eik, 'rep_name', b.rep_name, 'rep_egn', b.rep_egn, 'rep_phone', b.rep_phone,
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
