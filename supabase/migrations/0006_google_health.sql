-- Tare — Google Health (Fitbit) sync.
-- Tokens are server-only: RLS is on with no policies, so only the secret key
-- (the server) can read them. Health rows are readable by their owner.

create table public.google_health_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text,
  access_token text,
  access_token_expires_at timestamptz,
  scope text,
  connected_at timestamptz not null default now(),
  -- In Google's "Testing" mode a refresh token lasts 7 days.
  refresh_expires_at timestamptz,
  last_synced_at timestamptz,
  last_error text
);
alter table public.google_health_tokens enable row level security;

create table public.health_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null, -- sleep counts on the day you woke up
  sleep_minutes integer,
  sleep_deep_minutes integer,
  sleep_rem_minutes integer,
  sleep_light_minutes integer,
  sleep_awake_minutes integer,
  sleep_start timestamptz,
  sleep_end timestamptz,
  resting_hr integer,
  hrv_ms numeric,
  steps integer,
  synced_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.health_daily enable row level security;
create policy "read own health days" on public.health_daily
  for select to authenticated using (user_id = auth.uid());

create table public.health_workouts (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null, -- Google's data point name
  day date not null,
  start_time timestamptz not null,
  end_time timestamptz,
  exercise_type text,
  display_name text,
  active_minutes numeric,
  raw jsonb not null default '{}'::jsonb,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.health_workouts enable row level security;
create policy "read own workouts" on public.health_workouts
  for select to authenticated using (user_id = auth.uid());
create index health_workouts_user_day on public.health_workouts (user_id, day desc);
