-- Tare — pull Google Health data every hour.
-- Before running: replace YOUR_CRON_SECRET with the CRON_SECRET value in Vercel.

select cron.schedule(
  'tare-health-sync',
  '7 * * * *',
  $$
  select net.http_post(
    url := 'https://tare-six.vercel.app/api/cron/health-sync',
    headers := jsonb_build_object('Authorization', 'Bearer YOUR_CRON_SECRET')
  );
  $$
);
