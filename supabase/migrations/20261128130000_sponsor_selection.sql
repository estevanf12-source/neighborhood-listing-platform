-- ---------- Coordinates on properties (needed for distance tie-break) ---
alter table public.properties
  add column if not exists latitude  double precision check (latitude  is null or latitude  between -90  and 90),
  add column if not exists longitude double precision check (longitude is null or longitude between -180 and 180);

-- =====================================================================
-- Migration: 20261128120000_sponsor_selection.sql
-- Sponsors table + deterministic "one active sponsor per property" query
-- =====================================================================

-- ---------- Enums --------------------------------------------------------
do $$ begin
  create type public.campaign_status as enum ('PENDING', 'APPROVED', 'REJECTED', 'PAUSED');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.campaign_tier as enum ('SILVER', 'GOLD', 'PLATINUM');
exception when duplicate_object then null; end $$;

-- ---------- Table --------------------------------------------------------
create table if not exists public.sponsor_campaigns (
  id               uuid primary key default gen_random_uuid(),
  business_name    text not null check (char_length(business_name) between 2 and 120),
  tagline          text check (char_length(tagline) <= 140),
  tier             public.campaign_tier   not null,
  status           public.campaign_status not null default 'PENDING',
  start_date       date not null,
  end_date         date not null,
  latitude         double precision not null check (latitude  between -90  and 90),
  longitude        double precision not null check (longitude between -180 and 180),
  service_zips     text[] not null check (cardinality(service_zips) > 0),
  destination_url  text not null check (destination_url ~ '^https://'),  -- DB backstop; Zod does full validation
  impressions      integer not null default 0 check (impressions >= 0),
  created_at       timestamptz not null default now(),
  constraint campaigns_date_range_valid check (end_date >= start_date)
);

create index if not exists sponsor_campaigns_live_idx
  on public.sponsor_campaigns (status, start_date, end_date);
create index if not exists sponsor_campaigns_zips_gin
  on public.sponsor_campaigns using gin (service_zips);

-- ---------- RLS (defense in depth: the table itself only exposes live sponsors)
alter table public.sponsor_campaigns enable row level security;

drop policy if exists "public_read_live_campaigns" on public.sponsor_campaigns;
create policy "public_read_live_campaigns"
  on public.sponsor_campaigns for select
  to anon, authenticated
  using (status = 'APPROVED' and current_date between start_date and end_date);

grant select on public.sponsor_campaigns to anon, authenticated;

-- ---------- Selection function ------------------------------------------
-- Returns at most ONE sponsor for a property. SECURITY INVOKER so the
-- RLS policy above also applies to whoever calls it.
create or replace function public.get_active_sponsor(
  p_property_id uuid,
  p_max_miles   numeric default 5
)
returns table (
  sponsor_id       uuid,
  business_name    text,
  tagline          text,
  tier             public.campaign_tier,
  destination_url  text,
  distance_miles   numeric,
  impressions      integer
)
language sql
stable
security invoker
set search_path = public
as $$
  with prop as (
    select p.zip, p.latitude, p.longitude
    from public.properties p
    where p.id = p_property_id
  ),
  candidates as (
    select
      s.*,
      -- Haversine great-circle distance in miles (Earth radius 3958.8 mi)
      3958.8 * 2 * asin(sqrt(
          power(sin(radians(s.latitude  - prop.latitude)  / 2), 2)
        + cos(radians(prop.latitude)) * cos(radians(s.latitude))
        * power(sin(radians(s.longitude - prop.longitude) / 2), 2)
      )) as distance_mi,
      case s.tier
        when 'PLATINUM' then 3
        when 'GOLD'     then 2
        when 'SILVER'   then 1
      end as tier_rank
    from public.sponsor_campaigns s
    cross join prop
    where
      -- [1] ADMINISTRATIVE STATUS: only admin-approved sponsors
      s.status = 'APPROVED'
      -- [2] TEMPORAL VALIDITY: campaign is running today (inclusive both ends)
      and current_date between s.start_date and s.end_date
      -- [3a] SPATIAL / ZIP SCOPING: sponsor must serve this property's ZIP
      and prop.zip = any (s.service_zips)
  )
  select
    c.id, c.business_name, c.tagline, c.tier, c.destination_url,
    round(c.distance_mi::numeric, 2) as distance_miles,
    c.impressions
  from candidates c
  -- [3b] SPATIAL RADIUS: and be physically within p_max_miles
  where c.distance_mi <= p_max_miles
  -- DETERMINISTIC TIE-BREAKING (precedence order):
  order by
    c.tier_rank   desc,   -- (1) higher paid tier wins
    c.distance_mi asc,    -- (2) closer to the property wins
    c.impressions asc,    -- (3) fewer impressions wins (fair rotation)
    c.id          asc     -- (4) stable final tie-break so results never flicker
  limit 1;
$$;

grant execute on function public.get_active_sponsor(uuid, numeric) to anon, authenticated;
