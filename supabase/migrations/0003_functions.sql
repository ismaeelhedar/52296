-- =====================================================================
-- Business functions (RPCs). Each mirrors a function in src/lib/services.ts.
-- All are SECURITY DEFINER, check has_permission() themselves, and write the audit log
-- in the same transaction.
-- =====================================================================

create or replace function public.log_activity(p_action text, p_module text, p_entity text, p_entity_id text, p_meta jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into activity_logs (actor_user_id, actor_name_snapshot, action, module, entity_type, entity_id, metadata)
  values (auth.uid(), (select full_name from profiles where id = auth.uid()), p_action, p_module, p_entity, p_entity_id, coalesce(p_meta, '{}'::jsonb));
$$;
revoke all on function public.log_activity(text, text, text, text, jsonb) from public, anon, authenticated; -- internal only

-- ---------------------------------------------------------------- QR lifecycle
-- The server computes the token and its HMAC; only the hash reaches the database.
create or replace function public.generate_qr(p_guest_id uuid, p_token_hash text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_exp timestamptz;
begin
  if not has_permission('qr.generate') then raise exception 'FORBIDDEN'; end if;
  perform 1 from guests where id = p_guest_id and archived_at is null for update;
  if not found then raise exception 'GUEST_NOT_ACTIVE'; end if;
  if exists (select 1 from qr_codes where guest_id = p_guest_id and status = 'active') then raise exception 'QR_EXISTS'; end if;
  select case when qr_expiry then qr_expires_at end into v_exp from wedding_settings;
  insert into qr_codes (guest_id, token_hash, generated_by, expires_at) values (p_guest_id, p_token_hash, auth.uid(), v_exp) returning id into v_id;
  insert into qr_code_events (qr_code_id, actor_user_id, event_type) values (v_id, auth.uid(), 'generated');
  perform log_activity('qr.generated', 'qr', 'guest', p_guest_id::text);
  return v_id;
end $$;

create or replace function public.regenerate_qr(p_guest_id uuid, p_token_hash text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_old uuid; v_new uuid; v_exp timestamptz;
begin
  if not has_permission('qr.regenerate') then raise exception 'FORBIDDEN'; end if;
  perform 1 from guests where id = p_guest_id and archived_at is null for update;
  if not found then raise exception 'GUEST_NOT_ACTIVE'; end if;
  update qr_codes set status = 'replaced' where guest_id = p_guest_id and status = 'active' returning id into v_old;
  select case when qr_expiry then qr_expires_at end into v_exp from wedding_settings;
  insert into qr_codes (guest_id, token_hash, generated_by, expires_at) values (p_guest_id, p_token_hash, auth.uid(), v_exp) returning id into v_new;
  update qr_codes set replaced_by = v_new where id = v_old;
  insert into qr_code_events (qr_code_id, actor_user_id, event_type, metadata) values (v_new, auth.uid(), 'regenerated', jsonb_build_object('previous', v_old));
  perform log_activity('qr.regenerated', 'qr', 'guest', p_guest_id::text, jsonb_build_object('previousInvalidated', v_old is not null));
  return v_new;
end $$;

create or replace function public.revoke_qr(p_guest_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not has_permission('qr.revoke') then raise exception 'FORBIDDEN'; end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'REASON_REQUIRED'; end if;
  update qr_codes set status = 'revoked', revoked_by = auth.uid(), revoked_at = now(), revoke_reason = trim(p_reason)
   where guest_id = p_guest_id and status = 'active' returning id into v_id;
  if v_id is null then raise exception 'NO_ACTIVE_QR'; end if;
  insert into qr_code_events (qr_code_id, actor_user_id, event_type, metadata) values (v_id, auth.uid(), 'revoked', jsonb_build_object('reason', trim(p_reason)));
  perform log_activity('qr.revoked', 'qr', 'guest', p_guest_id::text, jsonb_build_object('reason', trim(p_reason)));
end $$;

-- ---------------------------------------------------------------- scan validation (server passes the HMAC, never the token)
create or replace function public.validate_scan(p_token_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q qr_codes%rowtype; g guests%rowtype; v_ci int; v_last record; v_cat text;
begin
  if not has_permission('checkin.scan') then raise exception 'FORBIDDEN'; end if;
  select * into q from qr_codes where token_hash = p_token_hash;
  if not found then
    insert into qr_code_events (actor_user_id, event_type) values (auth.uid(), 'scan_invalid');
    return jsonb_build_object('status', 'invalid');
  end if;
  select * into g from guests where id = q.guest_id;
  select name_ar into v_cat from guest_categories where id = g.category_id;
  if q.status = 'revoked' then
    insert into qr_code_events (qr_code_id, actor_user_id, event_type) values (q.id, auth.uid(), 'scan_revoked');
    perform log_activity('qr.scan_rejected', 'qr', 'guest', g.id::text, '{"reason":"revoked"}');
    return jsonb_build_object('status', 'revoked', 'guest', jsonb_build_object('name', g.full_name, 'code', g.guest_code, 'category', v_cat), 'revokedAt', q.revoked_at);
  end if;
  if q.status = 'replaced' then return jsonb_build_object('status', 'replaced', 'guest', jsonb_build_object('name', g.full_name, 'code', g.guest_code, 'category', v_cat)); end if;
  if q.status = 'expired' or (q.expires_at is not null and q.expires_at <= now()) then
    insert into qr_code_events (qr_code_id, actor_user_id, event_type) values (q.id, auth.uid(), 'scan_expired');
    return jsonb_build_object('status', 'expired', 'guest', jsonb_build_object('name', g.full_name, 'code', g.guest_code, 'category', v_cat));
  end if;
  if g.archived_at is not null then return jsonb_build_object('status', 'archived'); end if;
  select checked_in into v_ci from guest_attendance_summary where guest_id = g.id;
  select t.created_at, p.full_name as employee, t.checkin_method, t.attendees_count into v_last
    from attendance_transactions t join profiles p on p.id = t.employee_id where t.guest_id = g.id and t.kind = 'checkin' order by t.created_at desc limit 1;
  if v_ci >= g.allowed_attendees then insert into qr_code_events (qr_code_id, actor_user_id, event_type) values (q.id, auth.uid(), 'scan_duplicate'); end if;
  return jsonb_build_object(
    'status', case when v_ci >= g.allowed_attendees then 'fully_used' else 'valid' end,
    'qrId', q.id, 'guest', jsonb_build_object('id', g.id, 'name', g.full_name, 'code', g.guest_code, 'category', v_cat),
    'allowed', g.allowed_attendees, 'checkedIn', v_ci, 'remaining', greatest(g.allowed_attendees - v_ci, 0),
    'last', case when v_last is null then null else jsonb_build_object('at', v_last.created_at, 'employee', v_last.employee, 'method', v_last.checkin_method, 'count', v_last.attendees_count) end);
end $$;

-- ---------------------------------------------------------------- atomic, idempotent check-in
create or replace function public.perform_checkin(
  p_guest_id uuid, p_qr_code_id uuid, p_count int, p_method checkin_method, p_idempotency_key uuid, p_reason text default null, p_device text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_guest guests%rowtype; v_qr qr_codes%rowtype; v_prev attendance_transactions%rowtype; v_checked int; v_remaining int; v_tx attendance_transactions%rowtype; v_partial boolean;
begin
  if auth.uid() is null or not current_user_is_active() then raise exception 'UNAUTHENTICATED'; end if;
  if p_method = 'qr' and not (has_permission('checkin.scan') and has_permission('checkin.confirm')) then raise exception 'FORBIDDEN'; end if;
  if p_method = 'manual' and not has_permission('checkin.manual') then raise exception 'FORBIDDEN'; end if;
  if p_method = 'override' and not has_permission('checkin.override') then raise exception 'FORBIDDEN'; end if;
  if p_method = 'correction' then raise exception 'USE_correct_attendance'; end if;
  if p_method = 'override' and length(trim(coalesce(p_reason, ''))) < 10 then raise exception 'REASON_REQUIRED'; end if;
  if p_count is null or p_count < 1 then raise exception 'INVALID_COUNT'; end if;

  -- serialize everything for this invitation
  select * into v_guest from guests where id = p_guest_id for update;
  if not found or v_guest.archived_at is not null then raise exception 'GUEST_NOT_ACTIVE'; end if;

  -- idempotency: checked AFTER the lock so concurrent retries with the same key cannot both insert
  select * into v_prev from attendance_transactions where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('ok', true, 'replayed', true, 'code', v_prev.tx_code, 'count', v_prev.attendees_count, 'at', v_prev.created_at,
      'remaining', (select remaining from guest_attendance_summary where guest_id = p_guest_id));
  end if;

  if p_method = 'qr' then
    select * into v_qr from qr_codes where id = p_qr_code_id and guest_id = p_guest_id;
    if not found then raise exception 'QR_INVALID'; end if;
    if v_qr.status = 'revoked'  then raise exception 'QR_REVOKED'; end if;
    if v_qr.status = 'replaced' then raise exception 'QR_REPLACED'; end if;
    if v_qr.status = 'expired' or (v_qr.expires_at is not null and v_qr.expires_at <= now()) then raise exception 'QR_EXPIRED'; end if;
  end if;

  select coalesce(sum(attendees_count), 0) into v_checked from attendance_transactions where guest_id = p_guest_id and counts_toward_capacity;
  v_remaining := v_guest.allowed_attendees - v_checked;
  select partial_attendance into v_partial from wedding_settings;
  if p_method <> 'override' then
    if not v_partial and p_count <> v_remaining then raise exception 'PARTIAL_DISABLED'; end if;
    if p_count > v_remaining then raise exception 'CAPACITY_EXCEEDED' using detail = greatest(v_remaining, 0)::text; end if;
  end if;

  insert into attendance_transactions (guest_id, qr_code_id, kind, attendees_count, checkin_method, employee_id, counts_toward_capacity, idempotency_key, reason, device)
  values (p_guest_id, case when p_method = 'qr' then p_qr_code_id end, 'checkin', p_count, p_method, auth.uid(), p_method <> 'override', p_idempotency_key, nullif(trim(coalesce(p_reason, '')), ''), p_device)
  returning * into v_tx;

  if p_method = 'qr' then
    insert into qr_code_events (qr_code_id, actor_user_id, event_type, metadata) values (p_qr_code_id, auth.uid(), 'scan_success', jsonb_build_object('count', p_count));
  end if;
  perform log_activity('checkin.' || case p_method when 'qr' then 'confirm' else p_method::text end, 'checkin', 'guest', p_guest_id::text,
    jsonb_build_object('count', p_count, 'tx', v_tx.tx_code) || case when v_tx.reason is not null then jsonb_build_object('reason', v_tx.reason) else '{}'::jsonb end);

  return jsonb_build_object('ok', true, 'replayed', false, 'code', v_tx.tx_code, 'count', p_count, 'at', v_tx.created_at, 'method', p_method,
    'remaining', greatest(v_remaining - case when p_method = 'override' then 0 else p_count end, 0));
end $$;

-- ---------------------------------------------------------------- corrections (compensating rows only)
create or replace function public.correct_attendance(p_tx_id uuid, p_new_count int, p_reason text, p_full boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare v_orig attendance_transactions%rowtype; v_effective int; v_delta int; v_target int; v_total int; v_code text;
begin
  if p_full and not has_permission('checkin.undo') then raise exception 'FORBIDDEN'; end if;
  if not p_full and not has_permission('attendance.correct') then raise exception 'FORBIDDEN'; end if;
  if length(trim(coalesce(p_reason, ''))) < 10 then raise exception 'REASON_REQUIRED'; end if;
  select * into v_orig from attendance_transactions where id = p_tx_id and kind = 'checkin' for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_orig.status = 'reversed' then raise exception 'ALREADY_REVERSED'; end if;
  perform 1 from guests where id = v_orig.guest_id for update;

  v_target := case when p_full then 0 else p_new_count end;
  select v_orig.attendees_count + coalesce(sum(attendees_count), 0) into v_effective from attendance_transactions where reverses_transaction_id = v_orig.id;
  v_delta := v_target - v_effective;
  if v_delta >= 0 then raise exception 'NO_CHANGE'; end if;
  select coalesce(sum(attendees_count), 0) into v_total from attendance_transactions where guest_id = v_orig.guest_id and counts_toward_capacity;
  if v_orig.counts_toward_capacity and v_total + v_delta < 0 then raise exception 'NEGATIVE'; end if;

  insert into attendance_transactions (guest_id, kind, attendees_count, checkin_method, employee_id, counts_toward_capacity, idempotency_key, reason, reverses_transaction_id)
  values (v_orig.guest_id, 'reversal', v_delta, 'correction', auth.uid(), v_orig.counts_toward_capacity, gen_random_uuid(), trim(p_reason), v_orig.id)
  returning tx_code into v_code;
  update attendance_transactions set status = case when v_target = 0 then 'reversed'::tx_status else 'corrected'::tx_status end where id = v_orig.id;
  perform log_activity(case when p_full then 'checkin.undo' else 'attendance.correct' end, 'attendance', 'tx', v_code,
    jsonb_build_object('reverses', v_orig.tx_code, 'count', v_delta, 'reason', trim(p_reason)));
  return v_code;
end $$;

-- ---------------------------------------------------------------- reception search (minimal fields only)
create or replace function public.search_guests_for_checkin(p_q text) returns table (
  id uuid, name text, code text, masked_phone text, allowed int, checked_in int, remaining int, qr_status text
) language sql stable security definer set search_path = public as $$
  select g.id, g.full_name, g.guest_code,
         case when g.phone is null or g.phone = '' then '' else '••• ' || right(regexp_replace(g.phone, '\D', '', 'g'), 3) end,
         g.allowed_attendees, s.checked_in, s.remaining,
         coalesce((select q.status::text from qr_codes q where q.guest_id = g.id order by (q.status = 'active') desc, q.generated_at desc limit 1), 'none')
  from guests g join guest_attendance_summary s on s.guest_id = g.id
  where has_permission('guests.search') and g.archived_at is null and length(trim(p_q)) >= 2
    and (g.normalized_name like '%' || normalize_name(p_q) || '%' or g.guest_code ilike '%' || trim(p_q) || '%'
         or (length(regexp_replace(p_q, '\D', '', 'g')) >= 3 and g.normalized_phone like '%' || regexp_replace(regexp_replace(p_q, '\D', '', 'g'), '^0', '') || '%'))
  order by similarity(g.normalized_name, normalize_name(p_q)) desc
  limit 20
$$;

-- ---------------------------------------------------------------- duplicates (create/edit form)
create or replace function public.find_guest_duplicates(p_name text, p_phone text, p_exclude uuid default null) returns table (id uuid, name text, code text, same_phone boolean, sim real)
language sql stable security definer set search_path = public as $$
  select g.id, g.full_name, g.guest_code, (p_phone <> '' and g.normalized_phone = p_phone), similarity(g.normalized_name, normalize_name(p_name))
  from guests g
  where (has_permission('guests.create') or has_permission('guests.edit')) and g.archived_at is null and g.id is distinct from p_exclude
    and ((p_phone <> '' and g.normalized_phone = p_phone) or similarity(g.normalized_name, normalize_name(p_name)) >= 0.6)
  order by 4 desc, 5 desc limit 5
$$;

-- ---------------------------------------------------------------- dashboard
create or replace function public.dashboard_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  with gs as (select g.id, g.allowed_attendees a, s.checked_in c from guests g join guest_attendance_summary s on s.guest_id = g.id where g.archived_at is null)
  select case when not (has_permission('reports.view') or has_permission('attendance.view')) then null else jsonb_build_object(
    'invitations', (select count(*) from gs),
    'allowed', (select coalesce(sum(a), 0) from gs),
    'checked', (select coalesce(sum(c), 0) from gs),
    'noArrival', (select count(*) from gs where c = 0),
    'complete', (select count(*) from gs where c >= a),
    'partial', (select count(*) from gs where c > 0 and c < a),
    'last15', (select coalesce(sum(attendees_count), 0) from attendance_transactions where kind = 'checkin' and created_at >= now() - interval '15 minutes'),
    'byMethod', (select jsonb_object_agg(checkin_method, n) from (select checkin_method, sum(attendees_count) n from attendance_transactions where kind = 'checkin' group by 1) m)
  ) end
$$;

create or replace function public.checkin_timeline(p_minutes int default 15) returns table (bucket timestamptz, people int)
language sql stable security definer set search_path = public as $$
  select date_bin(make_interval(mins => p_minutes), t.created_at at time zone (select timezone from wedding_settings), timestamp '2000-01-01') at time zone (select timezone from wedding_settings),
         sum(t.attendees_count)::int
  from attendance_transactions t
  where (has_permission('reports.view') or has_permission('attendance.view')) and t.kind = 'checkin' and t.counts_toward_capacity
  group by 1 order by 1
$$;

-- ---------------------------------------------------------------- grants
revoke all on function public.generate_qr(uuid, text), public.regenerate_qr(uuid, text), public.revoke_qr(uuid, text), public.validate_scan(text),
  public.perform_checkin(uuid, uuid, int, checkin_method, uuid, text, text), public.correct_attendance(uuid, int, text, boolean),
  public.search_guests_for_checkin(text), public.find_guest_duplicates(text, text, uuid), public.dashboard_stats(), public.checkin_timeline(int) from public, anon;
grant execute on function public.generate_qr(uuid, text), public.regenerate_qr(uuid, text), public.revoke_qr(uuid, text), public.validate_scan(text),
  public.perform_checkin(uuid, uuid, int, checkin_method, uuid, text, text), public.correct_attendance(uuid, int, text, boolean),
  public.search_guests_for_checkin(text), public.find_guest_duplicates(text, text, uuid), public.dashboard_stats(), public.checkin_timeline(int) to authenticated;

-- realtime for the live dashboard
alter publication supabase_realtime add table public.attendance_transactions, public.qr_code_events;
