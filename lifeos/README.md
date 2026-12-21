# Life OS

Soumil's personal dashboard for phone and laptop. It reads Tare's data (meals,
Fitbit sleep and workouts, weight) and the Notion "Life" databases (Tasks,
Money, Ideas). Notion stays the single source of truth: ticking a task here
writes to Notion at once, and a tick made in Notion shows here within ~15 s.

It lives in this folder of the Tare repo and deploys as its own Vercel project.

## Pages

- `/` Home: one-line summary, 8 vitals (recovery, strain, kcal, protein, sleep,
  tasks, 10K countdown, pocket money), 24-hour day dial, 16-day momentum graph,
  today's tasks, 3D week, sleep stages, what needs you.
- `/body` Body: weight goal, 14-day calories, today's fuel, training for the next
  7 days (tickable), load vs recovery, road to the 10K, recovery stats, Fitbit
  activity, improving / slipping / needs attention.
- `/money`, `/ideas`: live from Notion. Ideas can be added and re-statused here.
- `/academics`: placeholder for phase 2.

Recovery and strain are our own estimates (see `lib/metrics.ts`), not Fitbit's
or Bevel's numbers.

## Setup (one time)

1. **Vercel:** Add New → Project → import `soumilmalik/tare` → set **Root
   Directory** to `lifeos` → add the environment variables from `.env.example`
   (copy the Supabase and Notion values from the Tare project) → Deploy.
2. **Supabase:** Authentication → URL Configuration → add
   `https://YOUR-LIFEOS-DOMAIN/auth/callback` to Redirect URLs.
3. **Notion:** open the Life page → ••• → Connections → add the same
   integration Tare's Day tab uses, so it can read Money and Ideas too.

Only the emails in `LIFEOS_EMAILS` can get in.
