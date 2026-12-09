-- =====================================================================
-- Permissions engine + Row Level Security
-- Server code checks permissions too; the database is the last line of defence.
-- =====================================================================

create or replace function public.current_user_is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active')
$$;

create or replace function public.has_permission(p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then false
    when not current_user_is_active() then false
    when exists (select 1 from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = auth.uid() and r.is_owner) then true
    else exists (
      select 1 from user_roles ur join role_permissions rp on rp.role_id = ur.role_id
      where ur.user_id = auth.uid() and rp.permission_key = p_key)
  end
$$;

create or replace function public.current_permissions() returns text[]
language sql stable security definer set search_path = public as $$
  select case
    when not current_user_is_active() then array[]::text[]
    when exists (select 1 from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = auth.uid() and r.is_owner)
      then (select array_agg(key order by key) from permissions)
    else coalesce((select array_agg(rp.permission_key order by rp.permission_key) from user_roles ur join role_permissions rp on rp.role_id = ur.role_id where ur.user_id = auth.uid()), array[]::text[])
  end
$$;

revoke all on function public.has_permission(text), public.current_permissions(), public.current_user_is_active() from public, anon;
grant execute on function public.has_permission(text), public.current_permissions(), public.current_user_is_active() to authenticated;

-- ---------------------------------------------------------------- last owner protection
create or replace function public.protect_last_owner_roles() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_owner text := (select id from roles where is_owner);
begin
  if old.role_id = v_owner and (tg_op = 'DELETE' or new.role_id <> v_owner) then
    if (select count(*) from user_roles ur join profiles p on p.id = ur.user_id
        where ur.role_id = v_owner and p.status = 'active' and ur.user_id <> old.user_id) = 0 then
      raise exception 'LAST_OWNER';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger user_roles_last_owner before update or delete on public.user_roles for each row execute function public.protect_last_owner_roles();

create or replace function public.protect_last_owner_profiles() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_owner text := (select id from roles where is_owner);
begin
  if old.status = 'active' and new.status <> 'active' and exists (select 1 from user_roles where user_id = old.id and role_id = v_owner) then
    if (select count(*) from user_roles ur join profiles p on p.id = ur.user_id
        where ur.role_id = v_owner and p.status = 'active' and ur.user_id <> old.id) = 0 then
      raise exception 'LAST_OWNER';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_last_owner before update on public.profiles for each row execute function public.protect_last_owner_profiles();

-- owner role cannot be edited, and its permissions are implicit (no rows)
create or replace function public.protect_owner_role() returns trigger language plpgsql as $$
begin
  if old.is_owner then raise exception 'OWNER_LOCKED'; end if;
  return coalesce(new, old);
end $$;
create trigger roles_owner_lock before update or delete on public.roles for each row execute function public.protect_owner_role();

create or replace function public.protect_owner_role_permissions() returns trigger language plpgsql as $$
declare v_role text;
begin
  v_role := case when tg_op = 'DELETE' then old.role_id else new.role_id end;
  if exists (select 1 from public.roles where id = v_role and is_owner) then raise exception 'OWNER_LOCKED'; end if;
  return coalesce(new, old);
end $$;
create trigger role_perms_owner_lock before insert or update or delete on public.role_permissions for each row execute function public.protect_owner_role_permissions();

-- ---------------------------------------------------------------- RLS
alter table public.profiles                enable row level security;
alter table public.roles                   enable row level security;
alter table public.permissions             enable row level security;
alter table public.role_permissions        enable row level security;
alter table public.user_roles              enable row level security;
alter table public.wedding_settings        enable row level security;
alter table public.guest_categories        enable row level security;
alter table public.guests                  enable row level security;
alter table public.qr_codes                enable row level security;
alter table public.qr_code_events          enable row level security;
alter table public.attendance_transactions enable row level security;
alter table public.activity_logs           enable row level security;

-- profiles: own row, or staff.view
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or has_permission('staff.view'));
create policy profiles_update_self on public.profiles for update to authenticated using (id = auth.uid() and has_permission('profile.edit'))
  with check (id = auth.uid()); -- role/status are not columns here; status changes go through RPCs below
-- roles & permissions: readable by roles.view (and own role for nav)
create policy roles_select on public.roles for select to authenticated using (has_permission('roles.view') or id in (select role_id from user_roles where user_id = auth.uid()));
create policy permissions_select on public.permissions for select to authenticated using (true);
create policy role_permissions_select on public.role_permissions for select to authenticated using (has_permission('roles.view') or role_id in (select role_id from user_roles where user_id = auth.uid()));
create policy user_roles_select on public.user_roles for select to authenticated using (user_id = auth.uid() or has_permission('staff.view'));
-- settings
create policy settings_select on public.wedding_settings for select to authenticated using (current_user_is_active());
create policy settings_update on public.wedding_settings for update to authenticated using (has_permission('settings.edit')) with check (has_permission('settings.edit'));
-- categories
create policy categories_select on public.guest_categories for select to authenticated using (has_permission('categories.view') or has_permission('guests.view'));
create policy categories_insert on public.guest_categories for insert to authenticated with check (has_permission('categories.create'));
create policy categories_update on public.guest_categories for update to authenticated using (has_permission('categories.edit') or has_permission('categories.delete'));
-- guests: full rows for guests.view; reception uses search_guests_for_checkin() (minimal fields)
create policy guests_select on public.guests for select to authenticated using (has_permission('guests.view'));
create policy guests_insert on public.guests for insert to authenticated with check (has_permission('guests.create'));
create policy guests_update on public.guests for update to authenticated using (has_permission('guests.edit') or has_permission('guests.archive'));
create policy guests_delete on public.guests for delete to authenticated using (
  has_permission('guests.delete') and not exists (select 1 from attendance_transactions t where t.guest_id = guests.id)
  and not exists (select 1 from qr_codes q where q.guest_id = guests.id));
-- QR, attendance, audit: read by permission, writes ONLY through security-definer RPCs
create policy qr_select on public.qr_codes for select to authenticated using (has_permission('qr.view'));
create policy qr_events_select on public.qr_code_events for select to authenticated using (has_permission('qr.view') or has_permission('reports.view'));
create policy tx_select on public.attendance_transactions for select to authenticated using (has_permission('attendance.view') or (employee_id = auth.uid() and has_permission('checkin.view')));
create policy activity_select on public.activity_logs for select to authenticated using (has_permission('activity.view'));

revoke insert, update, delete on public.qr_codes, public.qr_code_events, public.attendance_transactions, public.activity_logs,
  public.role_permissions, public.user_roles, public.roles from authenticated, anon;
revoke all on all tables in schema public from anon;
