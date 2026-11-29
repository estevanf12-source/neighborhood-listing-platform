-- =====================================================================
-- Lab 5: listings persistence + row-level security
-- Tables: profiles, properties, sponsors, property_sponsors, inquiries,
--         audit_events (extension)
-- Rules:
--   * RLS on every exposed table, default deny (no policy = no access)
--   * anon/public: read approved properties and active sponsors only
--   * owners: create records, edit/delete only their own UNAPPROVED records
--   * owners can never approve their own records or change ownership
--   * admins: no RLS bypass policy; approval runs in trusted server code
--     with the service role after a server-side role check
-- Safe to run on a project that already has public.profiles (from the
-- exam migration): profiles is created only if missing, columns added
-- only if missing.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Shared trigger: keep updated_at honest
-- ---------------------------------------------------------------------
create or replace function public.lab5_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists role text not null default 'member';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%role%') then
    alter table public.profiles
      add constraint profiles_role_check_lab5 check (role in ('member', 'admin'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_display_name_len_lab5') then
    alter table public.profiles
      add constraint profiles_display_name_len_lab5
      check (display_name is null or char_length(display_name) between 1 and 80);
  end if;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.lab5_set_updated_at();

-- New sign-ups get a 'member' profile. ON CONFLICT keeps this compatible
-- with any profile trigger an earlier migration already created.
create or replace function public.lab5_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_lab5 on auth.users;
create trigger on_auth_user_created_lab5
  after insert on auth.users
  for each row execute function public.lab5_handle_new_user();

revoke all on function public.lab5_handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- properties
-- ---------------------------------------------------------------------
create table public.properties (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references public.profiles (id) on delete cascade,
  title          text not null check (char_length(title) between 3 and 120),
  description    text check (description is null or char_length(description) <= 2000),
  street         text not null check (char_length(street) between 3 and 120),
  city           text not null check (char_length(city) between 2 and 80),
  state          char(2) not null check (state ~ '^[A-Z]{2}$'),
  zip            text not null check (zip ~ '^[0-9]{5}$'),
  price_cents    bigint not null check (price_cents > 0 and price_cents <= 100000000000),
  bedrooms       smallint not null check (bedrooms between 0 and 20),
  bathrooms      numeric(3,1) not null check (bathrooms between 0 and 20 and mod(bathrooms * 10, 5) = 0),
  sqft           integer check (sqft is null or sqft between 100 and 100000),
  property_type  text not null check (property_type in ('single_family', 'condo', 'townhouse', 'multi_family')),
  status         text not null default 'draft'
                 check (status in ('draft', 'pending', 'approved', 'rejected', 'archived')),
  approved_at    timestamptz,
  approved_by    uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  -- approval metadata must match status
  constraint properties_approval_consistent check (
    (status = 'approved' and approved_at is not null)
    or (status <> 'approved' and approved_at is null and approved_by is null)
  )
);

create index properties_owner_id_idx on public.properties (owner_id);
create index properties_status_city_idx on public.properties (status, city);

create trigger properties_set_updated_at
  before update on public.properties
  for each row execute function public.lab5_set_updated_at();

-- ---------------------------------------------------------------------
-- sponsors (local businesses shown next to listings)
-- ---------------------------------------------------------------------
create table public.sponsors (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid references public.profiles (id) on delete set null,
  name         text not null check (char_length(name) between 2 and 100),
  category     text not null check (category in ('lender', 'inspector', 'mover', 'contractor', 'insurance', 'other')),
  website_url  text check (website_url is null or website_url ~ '^https://[^\s]+$'),
  status       text not null default 'draft'
               check (status in ('draft', 'pending', 'active', 'inactive')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index sponsors_owner_id_idx on public.sponsors (owner_id);
create index sponsors_status_idx on public.sponsors (status);

create trigger sponsors_set_updated_at
  before update on public.sponsors
  for each row execute function public.lab5_set_updated_at();

-- ---------------------------------------------------------------------
-- property_sponsors (many-to-many join)
-- ---------------------------------------------------------------------
create table public.property_sponsors (
  property_id  uuid not null references public.properties (id) on delete cascade,
  sponsor_id   uuid not null references public.sponsors (id) on delete cascade,
  placement    text not null default 'sidebar' check (placement in ('sidebar', 'footer', 'featured')),
  created_at   timestamptz not null default now(),
  primary key (property_id, sponsor_id)
);

create index property_sponsors_sponsor_id_idx on public.property_sponsors (sponsor_id);

-- ---------------------------------------------------------------------
-- inquiries (buyer questions about a listing)
-- ---------------------------------------------------------------------
create table public.inquiries (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties (id) on delete cascade,
  sender_id    uuid references public.profiles (id) on delete set null,
  contact_email text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 254),
  message      text not null check (char_length(message) between 10 and 2000),
  created_at   timestamptz not null default now()
);

create index inquiries_property_id_idx on public.inquiries (property_id);
create index inquiries_sender_id_idx on public.inquiries (sender_id);

-- ---------------------------------------------------------------------
-- audit_events (extension) — written only by trusted server code
-- ---------------------------------------------------------------------
create table public.audit_events (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null check (action in ('property.approved', 'property.rejected', 'sponsor.activated', 'sponsor.deactivated')),
  entity_type text not null check (entity_type in ('property', 'sponsor')),
  entity_id   uuid not null,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- =====================================================================
-- Privileges: start from zero, then grant only what the API needs.
-- (Supabase grants ALL on new public tables to anon/authenticated by
-- default; RLS is the main wall, column grants are the second.)
-- =====================================================================
revoke all on public.profiles, public.properties, public.sponsors,
              public.property_sponsors, public.inquiries, public.audit_events
  from anon, authenticated;

-- anon: read-only public catalog
grant select on public.properties, public.sponsors, public.property_sponsors to anon;

-- authenticated: read + write, but never the approval / ownership columns
grant select on public.profiles, public.properties, public.sponsors,
                public.property_sponsors, public.inquiries to authenticated;

grant update (display_name) on public.profiles to authenticated;

grant insert (title, description, street, city, state, zip, price_cents,
              bedrooms, bathrooms, sqft, property_type, status, owner_id)
  on public.properties to authenticated;
grant update (title, description, street, city, state, zip, price_cents,
              bedrooms, bathrooms, sqft, property_type, status)
  on public.properties to authenticated;
grant delete on public.properties to authenticated;

grant insert (name, category, website_url, status, owner_id) on public.sponsors to authenticated;
grant update (name, category, website_url, status) on public.sponsors to authenticated;
grant delete on public.sponsors to authenticated;

grant insert (property_id, sponsor_id, placement) on public.property_sponsors to authenticated;
grant delete on public.property_sponsors to authenticated;

grant insert (property_id, sender_id, contact_email, message) on public.inquiries to authenticated;

-- audit_events: no anon/authenticated grants at all
grant all on public.profiles, public.properties, public.sponsors,
             public.property_sponsors, public.inquiries, public.audit_events
  to service_role;
grant usage on sequence public.audit_events_id_seq to service_role;

-- =====================================================================
-- Row-level security: enable on every table (default deny)
-- =====================================================================
alter table public.profiles          enable row level security;
alter table public.properties        enable row level security;
alter table public.sponsors          enable row level security;
alter table public.property_sponsors enable row level security;
alter table public.inquiries         enable row level security;
alter table public.audit_events      enable row level security;
-- audit_events intentionally has NO policies: only service_role (bypassrls) can touch it.

-- ---------------- profiles ----------------
drop policy if exists "lab5 profiles: read own" on public.profiles;
create policy "lab5 profiles: read own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "lab5 profiles: update own" on public.profiles;
create policy "lab5 profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
-- role is not in the column grant, so a member cannot promote themselves.

-- ---------------- properties ----------------
create policy "lab5 properties: public reads approved"
  on public.properties for select to anon, authenticated
  using (status = 'approved');

create policy "lab5 properties: owner reads own"
  on public.properties for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "lab5 properties: owner inserts unapproved"
  on public.properties for insert to authenticated
  with check (owner_id = (select auth.uid()) and status in ('draft', 'pending'));

create policy "lab5 properties: owner updates own unapproved"
  on public.properties for update to authenticated
  using (owner_id = (select auth.uid()) and status in ('draft', 'pending', 'rejected'))
  with check (owner_id = (select auth.uid()) and status in ('draft', 'pending'));

create policy "lab5 properties: owner deletes own unapproved"
  on public.properties for delete to authenticated
  using (owner_id = (select auth.uid()) and status in ('draft', 'pending', 'rejected'));

-- ---------------- sponsors ----------------
create policy "lab5 sponsors: public reads active"
  on public.sponsors for select to anon, authenticated
  using (status = 'active');

create policy "lab5 sponsors: owner reads own"
  on public.sponsors for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "lab5 sponsors: owner inserts unapproved"
  on public.sponsors for insert to authenticated
  with check (owner_id = (select auth.uid()) and status in ('draft', 'pending'));

create policy "lab5 sponsors: owner updates own unapproved"
  on public.sponsors for update to authenticated
  using (owner_id = (select auth.uid()) and status in ('draft', 'pending', 'inactive'))
  with check (owner_id = (select auth.uid()) and status in ('draft', 'pending'));

create policy "lab5 sponsors: owner deletes own unapproved"
  on public.sponsors for delete to authenticated
  using (owner_id = (select auth.uid()) and status in ('draft', 'pending', 'inactive'));

-- ---------------- property_sponsors ----------------
create policy "lab5 property_sponsors: public reads live pairs"
  on public.property_sponsors for select to anon, authenticated
  using (
    exists (select 1 from public.properties p where p.id = property_id and p.status = 'approved')
    and exists (select 1 from public.sponsors s where s.id = sponsor_id and s.status = 'active')
  );

create policy "lab5 property_sponsors: owner reads own"
  on public.property_sponsors for select to authenticated
  using (exists (select 1 from public.properties p
                 where p.id = property_id and p.owner_id = (select auth.uid())));

create policy "lab5 property_sponsors: owner links active sponsor"
  on public.property_sponsors for insert to authenticated
  with check (
    exists (select 1 from public.properties p
            where p.id = property_id
              and p.owner_id = (select auth.uid())
              and p.status in ('draft', 'pending', 'rejected'))
    and exists (select 1 from public.sponsors s where s.id = sponsor_id and s.status = 'active')
  );

create policy "lab5 property_sponsors: owner unlinks own unapproved"
  on public.property_sponsors for delete to authenticated
  using (exists (select 1 from public.properties p
                 where p.id = property_id
                   and p.owner_id = (select auth.uid())
                   and p.status in ('draft', 'pending', 'rejected')));

-- ---------------- inquiries ----------------
create policy "lab5 inquiries: signed-in user asks about approved listing"
  on public.inquiries for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (select 1 from public.properties p where p.id = property_id and p.status = 'approved')
  );

create policy "lab5 inquiries: sender reads own"
  on public.inquiries for select to authenticated
  using (sender_id = (select auth.uid()));

create policy "lab5 inquiries: listing owner reads inquiries on own listings"
  on public.inquiries for select to authenticated
  using (exists (select 1 from public.properties p
                 where p.id = property_id and p.owner_id = (select auth.uid())));
-- no update/delete policies on inquiries: immutable from the client

-- Lab 5 follow-up: if profiles.role has no default (exam schema), give it one
-- so sign-ups and the seed work. Uses 'client' when the role check allows it.
do $$
begin
  if (select column_default from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'role') is null then
    if exists (select 1 from pg_constraint
               where conrelid = 'public.profiles'::regclass and contype = 'c'
                 and pg_get_constraintdef(oid) ilike '%''client''%') then
      alter table public.profiles alter column role set default 'client';
    else
      alter table public.profiles alter column role set default 'member';
    end if;
  end if;
end;
$$;
