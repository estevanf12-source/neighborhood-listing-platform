-- =====================================================================
-- Lab 5 RLS test matrix
-- Actors: anon, owner_a, owner_b (other user), buyer, admin (client JWT),
--         service_role
-- Prereq: migration + supabase/seed.sql applied to a DEV project.
-- Run the whole file in the Supabase SQL editor (or psql).
-- Every test runs inside its own sub-transaction that is always rolled
-- back, so tests don't affect each other and no data is changed.
-- No credentials are used: identity is simulated with request.jwt.claims.
-- =====================================================================
begin;

create temp table lab5_results (
  n        serial,
  actor    text,
  test     text,
  expected text,
  actual   text,
  pass     boolean
) on commit drop;

create or replace function pg_temp.lab5_check(
  p_actor  text,
  p_test   text,
  p_sql    text,   -- a SELECT, or a DML statement with RETURNING
  p_expect text    -- 'rows:N' or 'denied'
) returns void
language plpgsql
as $fn$
declare
  v_role   text;
  v_sub    text;
  v_actual text;
begin
  case p_actor
    when 'anon'         then v_role := 'anon';          v_sub := null;
    when 'owner_a'      then v_role := 'authenticated'; v_sub := '11111111-1111-4111-8111-111111111111';
    when 'owner_b'      then v_role := 'authenticated'; v_sub := '22222222-2222-4222-8222-222222222222';
    when 'admin'        then v_role := 'authenticated'; v_sub := '33333333-3333-4333-8333-333333333333';
    when 'buyer'        then v_role := 'authenticated'; v_sub := '44444444-4444-4444-8444-444444444444';
    when 'service_role' then v_role := 'service_role';  v_sub := null;
    else raise exception 'unknown actor %', p_actor;
  end case;

  perform set_config(
    'request.jwt.claims',
    coalesce(json_build_object('sub', v_sub, 'role', v_role)::text, '{}'),
    true);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  execute format('set local role %I', v_role);

  begin
    execute format(
      'with t as (%s) select ''rows:'' || count(*) from t', p_sql)
      into v_actual;
    -- always undo the statement's effects
    raise exception using errcode = 'P0001', message = v_actual;
  exception
    when sqlstate 'P0001'      then v_actual := sqlerrm;
    when insufficient_privilege then v_actual := 'denied';
    when check_violation        then v_actual := 'denied (check constraint)';
  end;

  reset role;
  insert into lab5_results (actor, test, expected, actual, pass)
  values (p_actor, p_test, p_expect, v_actual,
          v_actual = p_expect or (p_expect = 'denied' and v_actual like 'denied%'));
end;
$fn$;

-- ---------------- anon (public visitor) ----------------
select pg_temp.lab5_check('anon', 'reads approved listings',
  $$select id from public.properties$$, 'rows:3');
select pg_temp.lab5_check('anon', 'cannot see draft/pending listings',
  $$select id from public.properties where status <> 'approved'$$, 'rows:0');
select pg_temp.lab5_check('anon', 'reads active sponsors only',
  $$select id from public.sponsors$$, 'rows:2');
select pg_temp.lab5_check('anon', 'sees only approved-listing + active-sponsor links',
  $$select property_id from public.property_sponsors$$, 'rows:3');
select pg_temp.lab5_check('anon', 'cannot insert a listing',
  $$insert into public.properties (owner_id, title, street, city, state, zip, price_cents, bedrooms, bathrooms, property_type)
    values ('11111111-1111-4111-8111-111111111111', 'Anon spam', '1 Spam St', 'Nowhere', 'CA', '90000', 100, 1, 1, 'condo') returning id$$, 'denied');
select pg_temp.lab5_check('anon', 'cannot update an approved listing',
  $$update public.properties set title = 'defaced' where id = 'a0000000-0000-4000-8000-000000000001' returning id$$, 'denied');
select pg_temp.lab5_check('anon', 'cannot read profiles',
  $$select id from public.profiles$$, 'denied');
select pg_temp.lab5_check('anon', 'cannot read inquiries',
  $$select id from public.inquiries$$, 'denied');
select pg_temp.lab5_check('anon', 'cannot read audit_events',
  $$select id from public.audit_events$$, 'denied');

-- ---------------- owner A ----------------
select pg_temp.lab5_check('owner_a', 'reads own (4) + others'' approved (1)',
  $$select id from public.properties$$, 'rows:5');
select pg_temp.lab5_check('owner_a', 'creates own draft listing',
  $$insert into public.properties (owner_id, title, street, city, state, zip, price_cents, bedrooms, bathrooms, property_type, status)
    values ('11111111-1111-4111-8111-111111111111', 'New fictional listing', '5 Test Ave', 'Fictionville', 'CA', '90001', 50000000, 2, 1, 'condo', 'draft') returning id$$, 'rows:1');
select pg_temp.lab5_check('owner_a', 'cannot insert as already approved',
  $$insert into public.properties (owner_id, title, street, city, state, zip, price_cents, bedrooms, bathrooms, property_type, status)
    values ('11111111-1111-4111-8111-111111111111', 'Self-approved', '5 Test Ave', 'Fictionville', 'CA', '90001', 50000000, 2, 1, 'condo', 'approved') returning id$$, 'denied');
select pg_temp.lab5_check('owner_a', 'cannot insert a listing owned by B',
  $$insert into public.properties (owner_id, title, street, city, state, zip, price_cents, bedrooms, bathrooms, property_type)
    values ('22222222-2222-4222-8222-222222222222', 'Spoofed owner', '5 Test Ave', 'Fictionville', 'CA', '90001', 50000000, 2, 1, 'condo') returning id$$, 'denied');
select pg_temp.lab5_check('owner_a', 'edits own draft',
  $$update public.properties set title = 'Birch Street Fixer v2' where id = 'a0000000-0000-4000-8000-000000000003' returning id$$, 'rows:1');
select pg_temp.lab5_check('owner_a', 'cannot edit own APPROVED listing',
  $$update public.properties set title = 'sneaky edit' where id = 'a0000000-0000-4000-8000-000000000001' returning id$$, 'rows:0');
select pg_temp.lab5_check('owner_a', 'cannot self-approve own pending listing',
  $$update public.properties set status = 'approved' where id = 'a0000000-0000-4000-8000-000000000004' returning id$$, 'denied');
select pg_temp.lab5_check('owner_a', 'cannot write approved_at column',
  $$update public.properties set approved_at = now() where id = 'a0000000-0000-4000-8000-000000000004' returning id$$, 'denied');
select pg_temp.lab5_check('owner_a', 'cannot transfer ownership',
  $$update public.properties set owner_id = '22222222-2222-4222-8222-222222222222' where id = 'a0000000-0000-4000-8000-000000000003' returning id$$, 'denied');
select pg_temp.lab5_check('owner_a', 'cannot edit B''s draft',
  $$update public.properties set title = 'hijack' where id = 'a0000000-0000-4000-8000-000000000006' returning id$$, 'rows:0');
select pg_temp.lab5_check('owner_a', 'deletes own draft',
  $$delete from public.properties where id = 'a0000000-0000-4000-8000-000000000003' returning id$$, 'rows:1');
select pg_temp.lab5_check('owner_a', 'cannot delete B''s draft',
  $$delete from public.properties where id = 'a0000000-0000-4000-8000-000000000006' returning id$$, 'rows:0');
select pg_temp.lab5_check('owner_a', 'cannot delete own approved listing',
  $$delete from public.properties where id = 'a0000000-0000-4000-8000-000000000001' returning id$$, 'rows:0');
select pg_temp.lab5_check('owner_a', 'cannot promote self to admin',
  $$update public.profiles set role = 'admin' where id = '11111111-1111-4111-8111-111111111111' returning id$$, 'denied');
select pg_temp.lab5_check('owner_a', 'can rename own profile',
  $$update public.profiles set display_name = 'Owner A renamed' where id = '11111111-1111-4111-8111-111111111111' returning id$$, 'rows:1');
select pg_temp.lab5_check('owner_a', 'cannot read other profiles',
  $$select id from public.profiles where id <> '11111111-1111-4111-8111-111111111111'$$, 'rows:0');
select pg_temp.lab5_check('owner_a', 'cannot link INACTIVE sponsor to own draft',
  $$insert into public.property_sponsors (property_id, sponsor_id) values ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000004') returning property_id$$, 'denied');
select pg_temp.lab5_check('owner_a', 'links active sponsor to own draft',
  $$insert into public.property_sponsors (property_id, sponsor_id) values ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001') returning property_id$$, 'rows:1');
select pg_temp.lab5_check('owner_a', 'reads inquiries on own listing',
  $$select id from public.inquiries$$, 'rows:1');
select pg_temp.lab5_check('owner_a', 'cannot write audit_events',
  $$insert into public.audit_events (action, entity_type, entity_id) values ('property.approved', 'property', 'a0000000-0000-4000-8000-000000000004') returning id$$, 'denied');

-- ---------------- owner B (the "other user") ----------------
select pg_temp.lab5_check('owner_b', 'cannot see A''s draft',
  $$select id from public.properties where id = 'a0000000-0000-4000-8000-000000000003'$$, 'rows:0');
select pg_temp.lab5_check('owner_b', 'cannot read inquiries on A''s listing',
  $$select id from public.inquiries$$, 'rows:0');
select pg_temp.lab5_check('owner_b', 'cannot edit A''s pending listing',
  $$update public.properties set title = 'hijack' where id = 'a0000000-0000-4000-8000-000000000004' returning id$$, 'rows:0');
select pg_temp.lab5_check('owner_b', 'sees own pending sponsor',
  $$select id from public.sponsors where status = 'pending'$$, 'rows:1');

-- ---------------- buyer ----------------
select pg_temp.lab5_check('buyer', 'sends inquiry on approved listing',
  $$insert into public.inquiries (property_id, sender_id, contact_email, message)
    values ('a0000000-0000-4000-8000-000000000002', '44444444-4444-4444-8444-444444444444', 'buyer@example.test', 'Fictional question about the condo.') returning id$$, 'rows:1');
select pg_temp.lab5_check('buyer', 'cannot inquire on a draft listing',
  $$insert into public.inquiries (property_id, sender_id, contact_email, message)
    values ('a0000000-0000-4000-8000-000000000003', '44444444-4444-4444-8444-444444444444', 'buyer@example.test', 'Probing a hidden draft listing.') returning id$$, 'denied');
select pg_temp.lab5_check('buyer', 'cannot spoof sender_id',
  $$insert into public.inquiries (property_id, sender_id, contact_email, message)
    values ('a0000000-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'b@example.test', 'Pretending to be owner B here.') returning id$$, 'denied');
select pg_temp.lab5_check('buyer', 'cannot edit own inquiry',
  $$update public.inquiries set message = 'edited after the fact' where id = 'c0000000-0000-4000-8000-000000000001' returning id$$, 'denied');
select pg_temp.lab5_check('buyer', 'reads own inquiry only',
  $$select id from public.inquiries$$, 'rows:1');

-- ---------------- admin using a normal client JWT ----------------
-- Admins get NO extra power through the public API; approval is server-side.
select pg_temp.lab5_check('admin', 'client JWT cannot approve others'' listings',
  $$update public.properties set status = 'approved' where id = 'a0000000-0000-4000-8000-000000000004' returning id$$, 'rows:0');
select pg_temp.lab5_check('admin', 'client JWT cannot see others'' drafts',
  $$select id from public.properties where status = 'draft'$$, 'rows:0');
select pg_temp.lab5_check('admin', 'can read own profile (server role check)',
  $$select role from public.profiles where id = '33333333-3333-4333-8333-333333333333' and role = 'admin'$$, 'rows:1');

-- ---------------- service_role (trusted server code only) ----------------
select pg_temp.lab5_check('service_role', 'reads every listing',
  $$select id from public.properties$$, 'rows:6');
select pg_temp.lab5_check('service_role', 'approves pending listing',
  $$update public.properties set status = 'approved', approved_at = now(), approved_by = '33333333-3333-4333-8333-333333333333'
    where id = 'a0000000-0000-4000-8000-000000000004' returning id$$, 'rows:1');
select pg_temp.lab5_check('service_role', 'writes audit event',
  $$insert into public.audit_events (actor_id, action, entity_type, entity_id) values ('33333333-3333-4333-8333-333333333333', 'property.approved', 'property', 'a0000000-0000-4000-8000-000000000004') returning id$$, 'rows:1');
select pg_temp.lab5_check('service_role', 'approval still needs approved_at (constraint)',
  $$update public.properties set status = 'approved' where id = 'a0000000-0000-4000-8000-000000000004' returning id$$, 'denied');

-- ---------------- RLS is on for every Lab 5 table ----------------
insert into lab5_results (actor, test, expected, actual, pass)
select 'catalog', 'RLS enabled on ' || c.relname, 'true', c.relrowsecurity::text, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('profiles', 'properties', 'sponsors', 'property_sponsors', 'inquiries', 'audit_events');

-- ---------------- results ----------------
-- summary first; the detailed table is the LAST statement so the
-- Supabase SQL editor (which shows only the last result) displays it.
select count(*) filter (where pass) as passed,
       count(*) filter (where not pass) as failed,
       count(*) as total
from lab5_results;

select n, actor, test, expected, actual,
       case when pass then 'PASS' else 'FAIL' end as result,
       (select count(*) filter (where pass) || '/' || count(*) from lab5_results) as summary
from lab5_results order by n;

rollback;
