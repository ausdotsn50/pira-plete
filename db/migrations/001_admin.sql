-- The admin (UC12 to UC24). Route, place, stop, line and fare guide records
-- are stored exactly as the JSON in data/ shapes them, checked by the same
-- Zod schemas (lib/schema.ts) before they're written, so the completeness
-- checks work on them unchanged.

create table if not exists admins (
  id serial primary key,
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

-- One row per signed-in browser. Only a hash of the cookie's token is kept.
create table if not exists admin_sessions (
  token_hash text primary key,
  admin_id integer not null references admins (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- Failed sign-ins, for the 5-in-15-minutes pause (UC12).
create table if not exists sign_in_failures (
  id serial primary key,
  email text not null,
  at timestamptz not null default now()
);
create index if not exists sign_in_failures_email_at on sign_in_failures (email, at);

-- Every LPTRP route is here from the seed (decision 0015). Published means
-- commuters get its trips, fares and line; a draft still shows its route plan
-- facts. (added_in_admin is dropped by 002: the admin adds and deletes no
-- routes.)
create table if not exists routes (
  lptrp_no integer primary key check (lptrp_no between 1 and 20),
  record jsonb not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  added_in_admin boolean not null default false,
  -- Goes up with every save, so two admins can't overwrite each other (UC16).
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists places (
  id text primary key,
  record jsonb not null
);

create table if not exists route_stops (
  lptrp_no integer not null references routes (lptrp_no) on delete cascade,
  position integer not null,
  record jsonb not null,
  primary key (lptrp_no, position)
);

-- A route's traced line; checked_at is set when it passes T8 to T11 (UC19).
create table if not exists route_lines (
  lptrp_no integer primary key references routes (lptrp_no) on delete cascade,
  record jsonb not null,
  checked_at timestamptz
);

create table if not exists route_photos (
  lptrp_no integer not null references routes (lptrp_no) on delete cascade,
  view text not null check (view in ('front', 'side')),
  content bytea not null,
  uploaded_at timestamptz not null default now(),
  primary key (lptrp_no, view)
);

create table if not exists fare_guides (
  id text primary key,
  record jsonb not null,
  created_at timestamptz not null default now()
);

-- Every change to route and fare data (UC24). Never edited or deleted.
create table if not exists change_log (
  id serial primary key,
  at timestamptz not null default now(),
  admin_email text not null,
  action text not null check (action in ('created', 'edited', 'published', 'unpublished', 'deleted')),
  entity text not null check (entity in ('route', 'fare_guide')),
  entity_id text not null,
  summary text not null
);

create or replace function change_log_is_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'The change log can''t be edited or deleted';
end;
$$;

drop trigger if exists change_log_append_only on change_log;
create trigger change_log_append_only
  before update or delete on change_log
  for each row execute function change_log_is_append_only();
