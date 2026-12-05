-- =====================================================================
-- Sponsor selector: SQL checks + explain plan. Run in the Supabase SQL editor
-- after migration 20261205120000. Everything is rolled back at the end.
-- Dates are relative to "today" in America/Los_Angeles, so it works any day.
-- =====================================================================
begin;

create temp table results (n int, check_name text, expected text, actual text, pass boolean) on commit drop;
grant insert, select on results to anon;

-- ---------- Fixture (fictional) -------------------------------------------
with t as (select (now() at time zone 'America/Los_Angeles')::date as d)
insert into public.sponsor_campaigns
  (id, business_name, tier, status, start_date, end_date, latitude, longitude, service_zips,
   destination_url, placements, internal_notes)
select v.id::uuid, v.name, v.tier::public.campaign_tier, v.status::public.campaign_status,
       t.d + v.s, t.d + v.e, v.lat, v.lng, v.zips, v.url, v.pl, 'internal: rate card / contact'
from t, (values
  ('11111111-1111-4111-8111-111111111111','Hillside Coffee Co.','GOLD','APPROVED',-30,26,34.0805,-118.184,array['90032'],'https://hillside-coffee.example.com',array['listing_sidebar','neighborhood_page']),
  ('22222222-2222-4222-8222-222222222222','Sunrise Movers','GOLD','APPROVED',-30,26,34.076,-118.19,array['90032'],'https://sunrise-movers.example.com',array['listing_sidebar','neighborhood_page']),
  ('33333333-3333-4333-8333-333333333333','Main Street Fitness','SILVER','APPROVED',-30,26,34.07,-118.21,array['90031'],'https://mainstreet-fitness.example.com',array['listing_sidebar','neighborhood_page']),
  ('44444444-4444-4444-8444-444444444444','Paused Bakery','PLATINUM','PAUSED',-30,26,34.08,-118.185,array['90032'],'https://paused-bakery.example.com',array['listing_sidebar']),
  ('55555555-5555-4555-8555-555555555555','Expired Hardware','PLATINUM','APPROVED',-60,-1,34.08,-118.185,array['90032'],'https://expired-hardware.example.com',array['listing_sidebar']),
  ('66666666-6666-4666-8666-666666666666','Future Florist','PLATINUM','APPROVED',1,30,34.08,-118.185,array['90032'],'https://future-florist.example.com',array['listing_sidebar']),
  ('88888888-8888-4888-8888-888888888888','Neighborhood-Page Deli','PLATINUM','APPROVED',-30,26,34.08,-118.185,array['90032'],'https://np-deli.example.com',array['neighborhood_page'])
) as v(id, name, tier, status, s, e, lat, lng, zips, url, pl);

-- ---------- Checks run as the public (anon) role -------------------------
set local role anon;

insert into results
select 1, 'candidates for 90032 sidebar: 2 exact-ZIP + 1 nearby',
       'Hillside Coffee Co.,Main Street Fitness,Sunrise Movers',
       string_agg(business_name, ',' order by business_name),
       string_agg(business_name, ',' order by business_name) = 'Hillside Coffee Co.,Main Street Fitness,Sunrise Movers'
from public.get_sponsor_candidates('listing_sidebar', '90032', 34.08, -118.185, 5);

insert into results
select 2, 'paused / expired / future / wrong-placement never returned', '0', count(*)::text, count(*) = 0
from public.get_sponsor_candidates('listing_sidebar', '90032', 34.08, -118.185, 5)
where business_name in ('Paused Bakery', 'Expired Hardware', 'Future Florist', 'Neighborhood-Page Deli');

insert into results
select 3, 'neighborhood_page placement includes the deli', '1', count(*)::text, count(*) = 1
from public.get_sponsor_candidates('neighborhood_page', '90032', 34.08, -118.185, 5)
where business_name = 'Neighborhood-Page Deli';

insert into results
select 4, '90210 (Beverly Hills) has no candidates -> house message', '0', count(*)::text, count(*) = 0
from public.get_sponsor_candidates('listing_sidebar', '90210', 34.09, -118.406, 5);

insert into results
select 5, 'get_live_sponsor: approved+live returns 1, paused returns 0', '1/0',
       (select count(*) from public.get_live_sponsor('11111111-1111-4111-8111-111111111111'))::text || '/' ||
       (select count(*) from public.get_live_sponsor('44444444-4444-4444-8444-444444444444'))::text,
       (select count(*) from public.get_live_sponsor('11111111-1111-4111-8111-111111111111')) = 1
   and (select count(*) from public.get_live_sponsor('44444444-4444-4444-8444-444444444444')) = 0;

do $$ begin
  perform internal_notes from public.sponsor_campaigns limit 1;
  insert into results values (6, 'anon cannot read internal_notes', 'permission denied', 'readable', false);
exception when insufficient_privilege then
  insert into results values (6, 'anon cannot read internal_notes', 'permission denied', 'permission denied', true);
end $$;

insert into public.sponsor_events (event_type, sponsor_id, placement, page_kind, zip)
values ('impression', '11111111-1111-4111-8111-111111111111', 'listing_sidebar', 'listing', '90032');
insert into results values (7, 'anon can insert an impression event', 'ok', 'ok', true);

do $$ declare n int; begin
  select count(*) into n from public.sponsor_events;
  insert into results values (8, 'anon cannot read event rows', '0 rows or denied', n::text || ' rows', n = 0);
exception when insufficient_privilege then
  insert into results values (8, 'anon cannot read event rows', '0 rows or denied', 'permission denied', true);
end $$;

reset role;

select n, check_name, expected, actual, case when pass then 'PASS' else 'FAIL' end as result
from results order by n;

-- ---------- Explain plan (lab step: inspect before adding indexes) ---------
set local role anon;
explain (analyze, costs off, timing off, summary off)
select s.id, s.business_name, s.tier from public.sponsor_campaigns s
where s.status = 'APPROVED'
  and 'listing_sidebar' = any (s.placements)
  and (now() at time zone 'America/Los_Angeles')::date between s.start_date and s.end_date
  and '90032' = any (s.service_zips);
reset role;

rollback;
