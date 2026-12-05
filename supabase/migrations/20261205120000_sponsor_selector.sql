-- =====================================================================
-- Migration: 20261205120000_sponsor_selector.sql
-- Lab: contextual sponsor selector (eligibility in SQL, tie-break in TS)
--   * placements: which slots a campaign is booked for
--   * internal_notes: admin-only, never returned by the public functions
--   * get_sponsor_candidates(): pre-filters eligible rows for ONE page
--   * get_live_sponsor(): one approved, live campaign by id (click/impression)
--   * sponsor_events: impressions + clicks with page context only (no IP)
-- =====================================================================

-- ---------- New columns ---------------------------------------------------
alter table public.sponsor_campaigns
  add column if not exists placements text[] not null
    default array['listing_sidebar', 'neighborhood_page']
    check (cardinality(placements) > 0
           and placements <@ array['listing_sidebar', 'neighborhood_page']),
  add column if not exists internal_notes text;   -- admin-only

-- ---------- Column-level read access --------------------------------------
-- anon/authenticated could read every column before. Restrict them to public
-- columns so internal_notes and impressions cannot be selected directly.
revoke select on public.sponsor_campaigns from anon, authenticated;
grant select (id, business_name, tagline, tier, status, start_date, end_date,
              latitude, longitude, service_zips, destination_url, placements)
  on public.sponsor_campaigns to anon, authenticated;

-- ---------- Candidates for one page --------------------------------------
-- Applies eligibility rules 1-3 and a coarse area filter (rule 5). Final
-- distance check and tie-break happen in selectSponsor() (src/lib/sponsors/select.ts),
-- so the logic is unit-testable and identical everywhere.
-- SECURITY INVOKER: the public_read_live_campaigns RLS policy still applies.
create or replace function public.get_sponsor_candidates(
  p_placement    text,
  p_zip          text,
  p_lat          double precision default null,
  p_lng          double precision default null,
  p_radius_miles double precision default 5
)
returns table (
  id uuid, business_name text, tagline text, tier public.campaign_tier,
  status public.campaign_status, start_date date, end_date date,
  placements text[], service_zips text[], latitude double precision,
  longitude double precision, destination_url text
)
language sql
stable
security invoker
set search_path = public
as $$
  select s.id, s.business_name, s.tagline, s.tier, s.status, s.start_date, s.end_date,
         s.placements, s.service_zips, s.latitude, s.longitude, s.destination_url
  from public.sponsor_campaigns s
  where s.status = 'APPROVED'                                            -- rule 1
    and p_placement = any (s.placements)                                 -- rule 2
    and (now() at time zone 'America/Los_Angeles')::date
        between s.start_date and s.end_date                              -- rule 3
    and (
      p_zip = any (s.service_zips)                                       -- rule 5a exact ZIP
      or (p_lat is not null and p_lng is not null                        -- rule 5b coarse box;
          and s.latitude  between p_lat - p_radius_miles / 69.0          --   exact miles are
                              and p_lat + p_radius_miles / 69.0          --   checked in TS
          and s.longitude between p_lng - p_radius_miles / (69.0 * cos(radians(p_lat)))
                              and p_lng + p_radius_miles / (69.0 * cos(radians(p_lat))))
    )
  order by s.id;   -- stable order; the real tie-break is in selectSponsor()
$$;

grant execute on function public.get_sponsor_candidates(text, text, double precision, double precision, double precision)
  to anon, authenticated;

-- ---------- One live campaign by id ---------------------------------------
create or replace function public.get_live_sponsor(p_id uuid)
returns table (
  id uuid, business_name text, tagline text, tier public.campaign_tier,
  status public.campaign_status, start_date date, end_date date,
  placements text[], service_zips text[], latitude double precision,
  longitude double precision, destination_url text
)
language sql
stable
security invoker
set search_path = public
as $$
  select s.id, s.business_name, s.tagline, s.tier, s.status, s.start_date, s.end_date,
         s.placements, s.service_zips, s.latitude, s.longitude, s.destination_url
  from public.sponsor_campaigns s
  where s.id = p_id
    and s.status = 'APPROVED'
    and (now() at time zone 'America/Los_Angeles')::date between s.start_date and s.end_date;
$$;

grant execute on function public.get_live_sponsor(uuid) to anon, authenticated;

-- ---------- Events: page context only -------------------------------------
create table if not exists public.sponsor_events (
  id          bigint generated always as identity primary key,
  event_type  text not null check (event_type in ('impression', 'click')),
  sponsor_id  uuid not null references public.sponsor_campaigns (id) on delete cascade,
  placement   text not null check (placement in ('listing_sidebar', 'neighborhood_page')),
  page_kind   text not null check (page_kind in ('listing', 'neighborhood')),
  zip         text not null check (zip ~ '^[0-9]{5}$'),   -- the LISTING's ZIP, not the visitor's
  occurred_at timestamptz not null default now()
  -- Deliberately no ip, user_agent, user_id, session or cookie columns.
);

alter table public.sponsor_events enable row level security;

drop policy if exists "anyone_can_log_events" on public.sponsor_events;
create policy "anyone_can_log_events"
  on public.sponsor_events for insert
  to anon, authenticated
  with check (true);   -- column checks above limit what can be written
-- No select policy: event rows are not readable through the public API.

grant insert on public.sponsor_events to anon, authenticated;

create index if not exists sponsor_events_sponsor_time_idx
  on public.sponsor_events (sponsor_id, occurred_at);

-- ---------- Fix: RLS date must use the same day as the selector ------------
-- The original policy used current_date (UTC on Supabase). From 4 pm to midnight
-- Pacific that is already "tomorrow", so a campaign would disappear on the evening
-- of its last day. Use the America/Los_Angeles date everywhere.
drop policy if exists "public_read_live_campaigns" on public.sponsor_campaigns;
create policy "public_read_live_campaigns"
  on public.sponsor_campaigns for select
  to anon, authenticated
  using (status = 'APPROVED'
         and (now() at time zone 'America/Los_Angeles')::date between start_date and end_date);
