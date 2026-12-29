-- Tare — copy meals and water to Google Health.
-- One row per meal or glass of water that Tare has copied to Google Health,
-- with the name Google gave it, so edits and deletes reach the same entry and
-- nothing is copied twice. Server-only: RLS on, no policies.

create table public.google_health_pushes (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('meal', 'water')),
  source_id uuid not null, -- meal_logs.id or water_logs.id
  remote_name text, -- users/me/dataTypes/<type>/dataPoints/<id>
  fingerprint text not null, -- what was sent, or 'pending' while copying
  pushed_at timestamptz not null default now(),
  primary key (kind, source_id)
);
alter table public.google_health_pushes enable row level security;
create index google_health_pushes_user on public.google_health_pushes (user_id);
