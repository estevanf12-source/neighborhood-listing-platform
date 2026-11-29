-- =====================================================================
-- Lab 5 seed — FICTIONAL DATA ONLY. Development project only.
-- No real people, addresses, emails, or businesses.
-- Run as the project owner (SQL editor / `supabase db reset`), which
-- bypasses RLS. Idempotent: safe to re-run.
-- =====================================================================

-- Test users (fictional; emails use the reserved .test TLD)
--   1111... owner A (member)      2222... owner B (member, "other user")
--   3333... admin                  4444... buyer (member)
insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-4111-8111-111111111111', 'owner.a@example.test', 'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'owner.b@example.test', 'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'admin@example.test',   'authenticated', 'authenticated'),
  ('44444444-4444-4444-8444-444444444444', 'buyer@example.test',   'authenticated', 'authenticated')
on conflict (id) do nothing;

insert into public.profiles (id, display_name)
values
  ('11111111-1111-4111-8111-111111111111', 'Owner A (fictional)'),
  ('22222222-2222-4222-8222-222222222222', 'Owner B (fictional)'),
  ('33333333-3333-4333-8333-333333333333', 'Admin (fictional)'),
  ('44444444-4444-4444-8444-444444444444', 'Buyer (fictional)')
on conflict (id) do update set display_name = excluded.display_name;
update public.profiles set role = 'admin' where id = '33333333-3333-4333-8333-333333333333';

-- Properties: mix of approved / draft / pending across two owners
insert into public.properties
  (id, owner_id, title, description, street, city, state, zip, price_cents,
   bedrooms, bathrooms, sqft, property_type, status, approved_at, approved_by)
values
  ('a0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'Sunny Maple Lane Bungalow', 'Fictional 3-bed near a fictional park.',
   '100 Maple Lane', 'Fictionville', 'CA', '90001', 72500000, 3, 2.0, 1450,
   'single_family', 'approved', now() - interval '3 days', '33333333-3333-4333-8333-333333333333'),
  ('a0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111',
   'Cedar Court Corner Condo', 'Fictional top-floor condo.',
   '22 Cedar Court', 'Fictionville', 'CA', '90002', 54900000, 2, 1.5, 980,
   'condo', 'approved', now() - interval '1 day', '33333333-3333-4333-8333-333333333333'),
  ('a0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111',
   'Birch Street Fixer (draft)', 'Owner A draft, not public.',
   '7 Birch Street', 'Sampletown', 'CA', '90003', 41000000, 2, 1.0, 900,
   'single_family', 'draft', null, null),
  ('a0000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111',
   'Willow Row Townhome (pending)', 'Owner A submitted for review.',
   '45 Willow Row', 'Sampletown', 'CA', '90004', 63000000, 3, 2.5, 1600,
   'townhouse', 'pending', null, null),
  ('a0000000-0000-4000-8000-000000000005', '22222222-2222-4222-8222-222222222222',
   'Oak Terrace Duplex', 'Owner B approved fictional duplex.',
   '300 Oak Terrace', 'Mocksburg', 'CA', '90005', 98000000, 4, 3.0, 2400,
   'multi_family', 'approved', now() - interval '5 days', '33333333-3333-4333-8333-333333333333'),
  ('a0000000-0000-4000-8000-000000000006', '22222222-2222-4222-8222-222222222222',
   'Pine Hollow Cottage (draft)', 'Owner B draft, not public.',
   '9 Pine Hollow', 'Mocksburg', 'CA', '90006', 35000000, 1, 1.0, 650,
   'single_family', 'draft', null, null)
on conflict (id) do nothing;

-- Sponsors: two active, one pending, one inactive
insert into public.sponsors (id, owner_id, name, category, website_url, status)
values
  ('b0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'Fictional Home Lending Co.', 'lender', 'https://lending.example.test', 'active'),
  ('b0000000-0000-4000-8000-000000000002', null,
   'Sample Inspections LLC', 'inspector', 'https://inspect.example.test', 'active'),
  ('b0000000-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222',
   'Mock Movers (pending)', 'mover', 'https://movers.example.test', 'pending'),
  ('b0000000-0000-4000-8000-000000000004', null,
   'Retired Roofing (inactive)', 'contractor', null, 'inactive')
on conflict (id) do nothing;

insert into public.property_sponsors (property_id, sponsor_id, placement)
values
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'featured'),
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 'sidebar'),
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000004', 'footer'),  -- inactive: hidden from public
  ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', 'sidebar'),  -- draft listing: hidden from public
  ('a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000002', 'sidebar')
on conflict do nothing;

insert into public.inquiries (id, property_id, sender_id, contact_email, message)
values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   '44444444-4444-4444-8444-444444444444', 'buyer@example.test',
   'Is the fictional bungalow still available for a showing?')
on conflict (id) do nothing;
