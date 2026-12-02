-- Run AFTER filling SMTP Secrets and the same random MAIL_CRON_SECRET in Vault.
-- Never put a real secret in this tracked file.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
do $$ begin
  if not exists(select 1 from vault.decrypted_secrets where name='our_universe_mail_cron' and length(decrypted_secret)>=32) then
    raise exception 'First create our_universe_mail_cron in Vault (random secret, 32+ characters) and use the SAME value as MAIL_CRON_SECRET in Edge Function Secrets';
  end if;
end $$;
select cron.schedule('our-universe-mail','*/5 * * * *',$job$
  select net.http_post(
    url:='https://clbmvqhojjuqlkezxrtv.supabase.co/functions/v1/mail-delivery',
    headers:=jsonb_build_object('Content-Type','application/json','x-mail-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name='our_universe_mail_cron')),
    body:='{}'::jsonb,
    timeout_milliseconds:=120000
  );
$job$);
