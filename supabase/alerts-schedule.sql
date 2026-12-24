-- The scheduled alert check: a Supabase job calls /api/alerts on the deployed site.
-- Run in the Supabase SQL editor (Gloomberg project). Safe to run again: it makes a new
-- token and replaces the jobs. Nothing here is a secret; the token is made inside the
-- database, kept in its Vault, and only its SHA-256 is stored where the site can read it.
--
-- Times are UTC (Singapore is UTC+8). Minute 23:
--   weekdays every 3 hours: 00:23 … 21:23 UTC = 08:23, 11:23, 14:23, 17:23, 20:23, 23:23, 02:23, 05:23 SGT.
--     03:23 / 06:23 catch BoJ decisions and the Asian session; 15:23 follows the ECB decision,
--     US data at 8:30 ET and the US open; 21:23 follows the US close and FOMC decisions.
--   weekends every 6 hours: 00:23, 06:23, 12:23, 18:23 UTC.

-- 1. The token.
do $$
declare
  token text := encode(extensions.gen_random_bytes(32), 'hex');
  old uuid := (select id from vault.secrets where name = 'gm_alerts_cron_token');
begin
  if old is null then
    perform vault.create_secret(token, 'gm_alerts_cron_token', 'Global Markets: lets the alert job call /api/alerts');
  else
    perform vault.update_secret(old, token);
  end if;
  insert into public.gm_kv (key, value, updated_at)
  values ('cron_auth', jsonb_build_object('sha256', encode(extensions.digest(token, 'sha256'), 'hex')), now())
  on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at;
end $$;

-- 2. The jobs. Put the site's production address in place of <SITE> (no trailing slash).
select cron.schedule(name, times, $job$
  select net.http_get(
    url := 'https://<SITE>/api/alerts',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'gm_alerts_cron_token')),
    timeout_milliseconds := 120000);
$job$)
from (values ('gm-alerts-weekday', '23 */3 * * 1-5'), ('gm-alerts-weekend', '23 */6 * * 0,6')) as j(name, times);

-- To check:  select jobname, status, start_time from cron.job_run_details d join cron.job j using (jobid)
--            where jobname like 'gm-alerts%' order by start_time desc limit 10;
--            select value->>'at', updated_at from public.gm_kv where key = 'server_alert_state';
-- To stop:   select cron.unschedule('gm-alerts-weekday'), cron.unschedule('gm-alerts-weekend');
