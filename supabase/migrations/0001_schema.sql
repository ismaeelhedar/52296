-- =====================================================================
-- Wedding Guest Management — schema
-- Mirrors src/lib/types.ts and the demo store (src/lib/store.ts).
-- =====================================================================
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
create extension if not exists citext;

create type public.account_status as enum ('active', 'suspended', 'deactivated');
create type public.qr_status      as enum ('active', 'revoked', 'replaced', 'expired');
create type public.checkin_method as enum ('qr', 'manual', 'override', 'correction');
create type public.tx_kind        as enum ('checkin', 'reversal');
create type public.tx_status      as enum ('valid', 'corrected', 'reversed');

-- ---------------------------------------------------------------- helpers
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- Mirrors normalizeName() in src/lib/normalize.ts
create or replace function public.normalize_name(p text) returns text language sql immutable as $$
  select regexp_replace(
           translate(
             regexp_replace(regexp_replace(lower(trim(coalesce(p, ''))), '[ً-ْٰ]', '', 'g'), 'ـ', '', 'g'),
             'أإآىة', 'ااايه'),
           '\s+', ' ', 'g')
$$;

-- ---------------------------------------------------------------- identity & RBAC
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete restrict,
  full_name        text not null check (length(trim(full_name)) >= 2),
  username         citext not null unique check (username ~ '^[A-Za-z0-9._]{3,30}$'),
  email            citext not null unique,
  phone            text,
  avatar_url       text,
  status           public.account_status not null default 'active',
  preferred_locale text not null default 'ar' check (preferred_locale in ('ar', 'en')),
  entrance         text,
  internal_notes   text,
  last_login_at    timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create table public.roles (
  id          text primary key,
  name_ar     text not null,
  name_en     text not null,
  description text not null default '',
  color       text not null default '#6F84A8',
  is_owner    boolean not null default false,
  is_system   boolean not null default false,
  archived    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index roles_single_owner on public.roles (is_owner) where is_owner;
create trigger roles_touch before update on public.roles for each row execute function public.touch_updated_at();

create table public.permissions (
  key            text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  module         text not null,
  action         text not null,
  description_ar text not null default '',
  description_en text not null default '',
  sort_order     int not null default 0
);

create table public.role_permissions (
  role_id        text not null references public.roles (id) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_id, permission_key)
);

create table public.user_roles (
  user_id     uuid primary key references public.profiles (id) on delete cascade, -- one role per user
  role_id     text not null references public.roles (id),
  assigned_by uuid references public.profiles (id),
  assigned_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- settings (single row)
create table public.wedding_settings (
  id                  boolean primary key default true check (id),
  wedding_name        text not null,
  groom_name          text not null,
  bride_name          text not null,
  monogram            text not null default '',
  wedding_date        date not null,
  wedding_time        time not null default '19:00',
  timezone            text not null default 'Asia/Damascus',
  venue_name          text not null default '',
  venue_address       text not null default '',
  logo_url            text,
  default_locale      text not null default 'ar' check (default_locale in ('ar', 'en')),
  partial_attendance  boolean not null default true,
  manual_search       boolean not null default true,
  auto_return         boolean not null default true,
  auto_return_seconds int not null default 4 check (auto_return_seconds between 2 and 15),
  haptics             boolean not null default true,
  override_policy     boolean not null default true,
  recent_count        int not null default 5 check (recent_count between 1 and 20),
  max_allowed         int not null default 10 check (max_allowed between 1 and 50),
  qr_expiry           boolean not null default false,
  qr_expires_at       timestamptz,
  duplicate_behaviour text not null default 'warn' check (duplicate_behaviour in ('warn', 'reject')),
  updated_at          timestamptz not null default now()
);
create trigger settings_touch before update on public.wedding_settings for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- guests
create table public.guest_categories (
  id          uuid primary key default gen_random_uuid(),
  name_ar     text not null,
  name_en     text not null,
  color       text not null default '#B9A27A' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order  int not null default 0,
  archived_at timestamptz,
  created_at  timestamptz not null default now()
);

create sequence public.guest_code_seq;

create table public.guests (
  id                uuid primary key default gen_random_uuid(),
  guest_code        text not null unique default ('WG-' || lpad(nextval('public.guest_code_seq')::text, 4, '0')), -- display only, never the QR token
  full_name         text not null check (length(trim(full_name)) >= 2),
  normalized_name   text generated always as (public.normalize_name(full_name)) stored,
  phone             text,
  normalized_phone  text,
  category_id       uuid references public.guest_categories (id),
  allowed_attendees int not null check (allowed_attendees > 0),
  notes             text not null default '',
  internal_reference text not null default '',
  created_by        uuid references public.profiles (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  archived_at       timestamptz
);
create index guests_name_trgm on public.guests using gin (normalized_name gin_trgm_ops);
create index guests_phone_idx on public.guests (normalized_phone);
create index guests_category_idx on public.guests (category_id);
create index guests_created_idx on public.guests (created_at);
create index guests_archived_idx on public.guests (archived_at);
create trigger guests_touch before update on public.guests for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- QR
create table public.qr_codes (
  id            uuid primary key default gen_random_uuid(),
  guest_id      uuid not null references public.guests (id) on delete restrict,
  token_hash    text not null unique, -- HMAC-SHA256(token, QR_TOKEN_PEPPER); plaintext is NEVER stored
  status        public.qr_status not null default 'active',
  generated_by  uuid references public.profiles (id),
  generated_at  timestamptz not null default now(),
  revoked_by    uuid references public.profiles (id),
  revoked_at    timestamptz,
  revoke_reason text,
  expires_at    timestamptz,
  replaced_by   uuid references public.qr_codes (id)
);
create unique index qr_one_active_per_guest on public.qr_codes (guest_id) where status = 'active';
create index qr_guest_idx on public.qr_codes (guest_id);

create table public.qr_code_events (
  id            uuid primary key default gen_random_uuid(),
  qr_code_id    uuid references public.qr_codes (id),
  actor_user_id uuid references public.profiles (id),
  event_type    text not null check (event_type in ('generated','downloaded','regenerated','revoked','expired','scan_success','scan_duplicate','scan_invalid','scan_revoked','scan_expired')),
  metadata      jsonb not null default '{}'::jsonb, -- never contains the token
  created_at    timestamptz not null default now()
);
create index qr_events_created_idx on public.qr_code_events (created_at);

-- ---------------------------------------------------------------- attendance
create sequence public.tx_code_seq start 1100;

create table public.attendance_transactions (
  id                      uuid primary key default gen_random_uuid(),
  tx_code                 text not null unique default ('TX-' || nextval('public.tx_code_seq')),
  guest_id                uuid not null references public.guests (id),
  qr_code_id              uuid references public.qr_codes (id),
  kind                    public.tx_kind not null default 'checkin',
  attendees_count         int not null check (attendees_count <> 0),
  checkin_method          public.checkin_method not null,
  employee_id             uuid not null references public.profiles (id),
  status                  public.tx_status not null default 'valid',
  counts_toward_capacity  boolean not null default true,
  idempotency_key         uuid not null unique,
  reason                  text,
  reverses_transaction_id uuid references public.attendance_transactions (id),
  device                  text,
  created_at              timestamptz not null default now(),
  check ((kind = 'checkin' and attendees_count > 0) or (kind = 'reversal' and attendees_count < 0 and reverses_transaction_id is not null)),
  check (checkin_method <> 'override' or length(trim(coalesce(reason, ''))) >= 10)
);
create index tx_guest_idx on public.attendance_transactions (guest_id, created_at);
create index tx_employee_idx on public.attendance_transactions (employee_id, created_at);
create index tx_created_idx on public.attendance_transactions (created_at);

-- ---------------------------------------------------------------- audit
create table public.activity_logs (
  id                  uuid primary key default gen_random_uuid(),
  actor_user_id       uuid references public.profiles (id),
  actor_name_snapshot text,
  action              text not null,
  module              text not null,
  entity_type         text not null,
  entity_id           text not null,
  metadata            jsonb not null default '{}'::jsonb, -- safe fields only: no passwords, no tokens
  request_id          text,
  user_agent          text,
  created_at          timestamptz not null default now()
);
create index activity_created_idx on public.activity_logs (created_at desc);
create index activity_actor_idx on public.activity_logs (actor_user_id, created_at desc);

-- ---------------------------------------------------------------- derived view
-- checked-in = sum of ALL capacity-counting rows, including negative reversals (status is informational).
create or replace view public.guest_attendance_summary with (security_invoker = true) as
select g.id as guest_id,
       g.allowed_attendees as allowed,
       greatest(coalesce(sum(t.attendees_count) filter (where t.counts_toward_capacity), 0), 0)::int as checked_in,
       greatest(g.allowed_attendees - coalesce(sum(t.attendees_count) filter (where t.counts_toward_capacity), 0), 0)::int as remaining,
       max(t.created_at) filter (where t.kind = 'checkin') as last_checkin_at
from public.guests g
left join public.attendance_transactions t on t.guest_id = g.id
group by g.id;
