-- 082: a client's source can be "cold contact" — found through a listing or a site, not known before.
-- Safe to run again.

alter table public.clients drop constraint if exists clients_source_check;
alter table public.clients add constraint clients_source_check check (source in (
  'personal', 'referral', 'cold', 'agency', 'email', 'google', 'facebook', 'instagram', 'tiktok',
  'realistimo', 'billboard', 'flyers', 'banner', 'open_house', 'website', 'form'
));
