-- Run after migrations + seed on a test database:  psql -v ON_ERROR_STOP=1 -f supabase/tests/checkin_test.sql
-- Each block raises an exception if an expectation fails.
\set QUIET on
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-000000000001', 'owner@t'), ('00000000-0000-0000-0000-000000000002', 'staff@t'),
 ('00000000-0000-0000-0000-000000000003', 'viewer@t'), ('00000000-0000-0000-0000-000000000004', 'manager@t');
insert into public.profiles (id, full_name, username, email) values
 ('00000000-0000-0000-0000-000000000001', 'Owner One', 'owner', 'owner@t'), ('00000000-0000-0000-0000-000000000002', 'Staff Two', 'staff', 'staff@t'),
 ('00000000-0000-0000-0000-000000000003', 'Viewer Three', 'viewer', 'viewer@t'), ('00000000-0000-0000-0000-000000000004', 'Manager Four', 'manager', 'manager@t');
insert into public.user_roles (user_id, role_id) values
 ('00000000-0000-0000-0000-000000000001', 'owner'), ('00000000-0000-0000-0000-000000000002', 'reception_staff'),
 ('00000000-0000-0000-0000-000000000003', 'viewer'), ('00000000-0000-0000-0000-000000000004', 'reception_manager');
insert into public.guests (id, full_name, allowed_attendees, category_id) values
 ('10000000-0000-0000-0000-000000000001', 'عائلة الأحمد', 3, (select id from guest_categories order by sort_order limit 1)),
 ('10000000-0000-0000-0000-000000000002', 'رامي خوري', 1, (select id from guest_categories order by sort_order limit 1)),
 ('10000000-0000-0000-0000-000000000003', 'عائلة النجار', 2, (select id from guest_categories order by sort_order limit 1));

create or replace function pg_temp.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, false) $$;
create or replace function pg_temp.expect_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then
    if position(p_code in sqlerrm) = 0 then raise exception 'expected % but got %', p_code, sqlerrm; end if; return; end;
  raise exception 'expected error % but the statement succeeded', p_code;
end $$;

-- owner generates QR codes (server passes HMAC hashes)
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
set role authenticated;
select public.generate_qr('10000000-0000-0000-0000-000000000001', 'hash-ahmad') is not null as qr1;
select public.generate_qr('10000000-0000-0000-0000-000000000002', 'hash-rami') is not null as qr2;
select public.generate_qr('10000000-0000-0000-0000-000000000003', 'hash-najjar') is not null as qr3;
select pg_temp.expect_error($$select public.generate_qr('10000000-0000-0000-0000-000000000001', 'hash-x')$$, 'QR_EXISTS');
select public.revoke_qr('10000000-0000-0000-0000-000000000003', 'shared by mistake');
reset role;

-- staff: validate + partial check-in 2 of 3, then 1, then capacity exceeded
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
set role authenticated;
do $$ declare r jsonb; q uuid; begin
  r := public.validate_scan('hash-ahmad');
  if r->>'status' <> 'valid' or (r->>'remaining')::int <> 3 then raise exception 'validate expected valid/3, got %', r; end if;
  q := (r->>'qrId')::uuid;
  r := public.perform_checkin('10000000-0000-0000-0000-000000000001', q, 2, 'qr', '20000000-0000-0000-0000-000000000001');
  if (r->>'remaining')::int <> 1 then raise exception 'after 2 expected remaining 1, got %', r; end if;
  -- idempotent replay: same key must not insert again
  r := public.perform_checkin('10000000-0000-0000-0000-000000000001', q, 2, 'qr', '20000000-0000-0000-0000-000000000001');
  if (r->>'replayed')::boolean is not true then raise exception 'expected replay, got %', r; end if;
  r := public.perform_checkin('10000000-0000-0000-0000-000000000001', q, 1, 'qr', '20000000-0000-0000-0000-000000000002');
  if (r->>'remaining')::int <> 0 then raise exception 'expected remaining 0, got %', r; end if;
  r := public.validate_scan('hash-ahmad');
  if r->>'status' <> 'fully_used' then raise exception 'expected fully_used, got %', r; end if;
  if public.validate_scan('hash-najjar')->>'status' <> 'revoked' then raise exception 'revoked code accepted'; end if;
  if public.validate_scan('nope')->>'status' <> 'invalid' then raise exception 'invalid code accepted'; end if;
  raise notice 'PASS partial attendance, idempotency, fully used, revoked, invalid';
end $$;
-- staff cannot read qr_codes (RLS), so take the id from validate_scan like the app does
select pg_temp.expect_error(format($f$select public.perform_checkin('10000000-0000-0000-0000-000000000001', %L, 1, 'qr', gen_random_uuid())$f$, public.validate_scan('hash-ahmad')->>'qrId'), 'CAPACITY_EXCEEDED');
select pg_temp.expect_error($$select public.perform_checkin('10000000-0000-0000-0000-000000000001', null, 1, 'override', gen_random_uuid(), 'manager approved the extra guest')$$, 'FORBIDDEN');
-- RLS: staff cannot read the full guests table or write transactions directly
do $$ begin if (select count(*) from public.guests) <> 0 then raise exception 'staff can read guests table'; end if; raise notice 'PASS RLS hides guests from staff'; end $$;
select pg_temp.expect_error($$insert into public.attendance_transactions (guest_id, attendees_count, checkin_method, employee_id, idempotency_key) values ('10000000-0000-0000-0000-000000000002', 1, 'manual', auth.uid(), gen_random_uuid())$$, 'permission denied');
-- staff search returns minimal fields only
do $$ begin if (select count(*) from public.search_guests_for_checkin('خوري')) <> 1 then raise exception 'search failed'; end if; raise notice 'PASS minimal manual search'; end $$;
reset role;

-- viewer: no check-in at all
select pg_temp.as_user('00000000-0000-0000-0000-000000000003');
set role authenticated;
select pg_temp.expect_error($$select public.validate_scan('hash-rami')$$, 'FORBIDDEN');
reset role;

-- manager: override needs a reason, then works without consuming capacity; correction makes a reversal row
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
set role authenticated;
select pg_temp.expect_error($$select public.perform_checkin('10000000-0000-0000-0000-000000000001', null, 1, 'override', gen_random_uuid(), 'short')$$, 'REASON_REQUIRED');
do $$ declare r jsonb; v_code text; v_ci int; begin
  r := public.perform_checkin('10000000-0000-0000-0000-000000000001', null, 1, 'override', gen_random_uuid(), 'cousin arrived, approved by the groom');
  select checked_in into v_ci from public.guest_attendance_summary where guest_id = '10000000-0000-0000-0000-000000000001';
  if v_ci <> 3 then raise exception 'override must not consume capacity (checked_in=%)', v_ci; end if;
  v_code := public.correct_attendance((select id from attendance_transactions where idempotency_key = '20000000-0000-0000-0000-000000000001'), 1, 'pressed plus once too many');
  select checked_in into v_ci from public.guest_attendance_summary where guest_id = '10000000-0000-0000-0000-000000000001';
  if v_ci <> 2 then raise exception 'after correction expected 2, got %', v_ci; end if;
  if (select status from attendance_transactions where idempotency_key = '20000000-0000-0000-0000-000000000001') <> 'corrected' then raise exception 'original not marked corrected'; end if;
  raise notice 'PASS override (no capacity), correction via reversal %', v_code;
end $$;
reset role;

-- last active owner cannot be demoted or suspended; owner role is locked
select pg_temp.expect_error($$update public.user_roles set role_id = 'viewer' where user_id = '00000000-0000-0000-0000-000000000001'$$, 'LAST_OWNER');
select pg_temp.expect_error($$update public.profiles set status = 'suspended' where id = '00000000-0000-0000-0000-000000000001'$$, 'LAST_OWNER');
select pg_temp.expect_error($$insert into public.role_permissions values ('owner', 'guests.view')$$, 'OWNER_LOCKED');
\echo ALL SQL TESTS PASSED
