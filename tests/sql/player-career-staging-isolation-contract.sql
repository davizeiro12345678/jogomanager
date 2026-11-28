-- Run only against the isolated, disposable staging database.
-- Uses actual deployed RPC/RLS; JWT claims are simulated in SQL, not a login.
-- All fixtures are rolled back. Never run this contract in production.
BEGIN;
SET LOCAL statement_timeout='20s';
SET LOCAL plpgsql.check_asserts=on;
SELECT set_config('jm.qa.user_a',gen_random_uuid()::text,true),set_config('jm.qa.user_b',gen_random_uuid()::text,true);
INSERT INTO auth.users(id,email,email_confirmed_at) SELECT id,id::text||'@example.invalid',now() FROM (SELECT current_setting('jm.qa.user_a')::uuid AS id UNION ALL SELECT current_setting('jm.qa.user_b')::uuid) s;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',current_setting('jm.qa.user_a'),true),set_config('request.jwt.claim.role','authenticated',true),set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('jm.qa.user_a'),'role','authenticated','aal','aal1')::text,true);
DO $qa$
DECLARE s text; r bigint; st jsonb:='{"version":1,"slot":1,"seed":"qa","season":1,"week":1}'::jsonb;
BEGIN
 ASSERT NOT has_table_privilege(current_user,'public.player_careers','INSERT');
 SELECT status,new_revision INTO s,r FROM public.mutate_player_career(1,0,'save',st);
 ASSERT (s,r)=('applied',1::bigint);
 SELECT status,new_revision INTO s,r FROM public.mutate_player_career(1,0,'save',st);
 ASSERT (s,r)=('conflict',1::bigint);
 SELECT status,new_revision INTO s,r FROM public.mutate_player_career(1,1,'save',st||'{"week":2}'::jsonb);
 ASSERT (s,r)=('applied',2::bigint);
 SELECT status,new_revision INTO s,r FROM public.mutate_player_career(1,2,'save',st);
 ASSERT (s,r)=('conflict',2::bigint);
END $qa$;
SELECT set_config('request.jwt.claim.sub',current_setting('jm.qa.user_b'),true),set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('jm.qa.user_b'),'role','authenticated','aal','aal1')::text,true);
DO $qa$
DECLARE s text; r bigint;
BEGIN
 ASSERT NOT EXISTS(SELECT 1 FROM public.player_careers WHERE user_id=current_setting('jm.qa.user_a')::uuid);
 SELECT status,new_revision INTO s,r FROM public.mutate_player_career(1,2,'delete');
 ASSERT (s,r)=('conflict',0::bigint);
END $qa$;
SELECT set_config('request.jwt.claim.sub',current_setting('jm.qa.user_a'),true),set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('jm.qa.user_a'),'role','authenticated','aal','aal1')::text,true);
DO $qa$
DECLARE s text; r bigint;
BEGIN
 ASSERT (SELECT sync_revision FROM public.player_careers WHERE slot=1)=2;
 SELECT status,new_revision INTO s,r FROM public.mutate_player_career(1,2,'delete');
 ASSERT (s,r)=('applied',3::bigint);
 SELECT status,new_revision INTO s,r FROM public.mutate_player_career(1,2,'save','{"version":1,"slot":1,"seed":"qa","season":1,"week":2}'::jsonb);
 ASSERT (s,r)=('conflict',3::bigint);
END $qa$;
-- Enrolled MFA must gate the same owner RPC and direct reads.
-- Synthetic factor metadata only; no real OTP, secret, or Auth login.
RESET ROLE;
INSERT INTO auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
VALUES(gen_random_uuid(),current_setting('jm.qa.user_a')::uuid,'totp','verified',now(),now());
SET LOCAL ROLE authenticated;
DO $qa_mfa$
BEGIN
 ASSERT NOT app_private.mfa_session_allowed(), 'AAL1 must not satisfy enrolled MFA';
 ASSERT NOT EXISTS(SELECT 1 FROM public.player_careers WHERE slot=1), 'AAL1 must not read the owner career';
 BEGIN
  PERFORM public.mutate_player_career(1,3,'save','{"version":1,"slot":1,"seed":"qa","season":1,"week":2}'::jsonb);
  RAISE EXCEPTION 'AAL1 unexpectedly mutated career';
 EXCEPTION WHEN SQLSTATE '28000' THEN
  ASSERT SQLERRM='MFA verification required', 'unexpected rejection reason';
 END;
END $qa_mfa$;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('jm.qa.user_a'),'role','authenticated','aal','aal2')::text,true);
DO $qa_mfa$
DECLARE s text; r bigint;
BEGIN
 ASSERT app_private.mfa_session_allowed(), 'AAL2 must satisfy enrolled MFA';
 ASSERT (SELECT sync_revision FROM public.player_careers WHERE slot=1)=3, 'blocked mutation must not advance revision';
 SELECT status,new_revision INTO s,r FROM public.mutate_player_career(1,3,'save','{"version":1,"slot":1,"seed":"qa","season":1,"week":2}'::jsonb);
 ASSERT (s,r)=('applied',4::bigint), 'AAL2 owner must be able to restore';
END $qa_mfa$;
RESET ROLE;
DO $qa_anon$
BEGIN
 ASSERT NOT has_function_privilege('anon','public.mutate_player_career(integer,bigint,text,jsonb)','EXECUTE'), 'anonymous RPC access must remain revoked';
END $qa_anon$;
ROLLBACK;
