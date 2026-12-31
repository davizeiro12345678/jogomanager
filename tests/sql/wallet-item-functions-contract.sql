-- Every wallet function is called with something to spend or receive: the calls that
-- refuse never reach the UPDATE that used to stop with "column reference is ambiguous".
-- Run only on a disposable database; everything is rolled back.
BEGIN;
DO $contract$
DECLARE
  player constant uuid := '00000000-0000-4000-8000-000000000091';
  got record;
  first_until timestamptz;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (player, 'wallet-contract@example.test');
  INSERT INTO public.user_wallet (user_id) VALUES (player) ON CONFLICT (user_id) DO NOTHING;

  -- Stored report: one is spent, and an empty stock refuses without going negative.
  UPDATE public.user_wallet SET coins = 0, scout_reports = 1, training_boosts = 0,
    season_pass = false, season_pass_until = NULL WHERE user_id = player;
  SELECT * INTO got FROM public.use_scout_report(player);
  ASSERT got.used AND got.scout_reports = 0 AND NOT got.free_with_pass, 'stored report not spent';
  SELECT * INTO got FROM public.use_scout_report(player);
  ASSERT NOT got.used AND got.scout_reports = 0, 'empty stock accepted';

  -- Exchange: fixed prices, one item per call, refusal keeps the coins.
  UPDATE public.user_wallet SET coins = 1000 WHERE user_id = player;
  SELECT * INTO got FROM public.exchange_coins_for_item(player, 'scout_report');
  ASSERT got.ok AND got.coins = 850 AND got.scout_reports = 1, 'report exchange wrong';
  SELECT * INTO got FROM public.exchange_coins_for_item(player, 'training_boost');
  ASSERT got.ok AND got.coins = 450 AND got.training_boosts = 1, 'boost exchange wrong';
  UPDATE public.user_wallet SET coins = 149 WHERE user_id = player;
  SELECT * INTO got FROM public.exchange_coins_for_item(player, 'scout_report');
  ASSERT NOT got.ok AND got.coins = 149 AND got.scout_reports = 1, 'exchange without coins accepted';
  BEGIN
    PERFORM public.exchange_coins_for_item(player, 'season_pass');
    RAISE EXCEPTION 'unknown item accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'invalid_item' THEN RAISE; END IF;
  END;

  -- Weekly pass coins: only with an active pass, once every seven days.
  SELECT * INTO got FROM public.claim_season_pass_coins(player);
  ASSERT NOT got.claimed AND got.coins = 149, 'coins without a pass';
  UPDATE public.user_wallet SET season_pass = true, season_pass_until = now() + interval '30 days'
    WHERE user_id = player;
  SELECT * INTO got FROM public.claim_season_pass_coins(player);
  ASSERT got.claimed AND got.coins = 449 AND got.next_claim_at > now(), 'weekly coins not paid';
  SELECT * INTO got FROM public.claim_season_pass_coins(player);
  ASSERT NOT got.claimed AND got.coins = 449, 'weekly coins paid twice';
  SELECT * INTO got FROM public.use_scout_report(player);
  ASSERT got.used AND got.free_with_pass AND got.scout_reports = 1, 'pass spent a stored report';

  -- Boosts add up instead of restarting the week.
  UPDATE public.user_wallet SET training_boosts = 2 WHERE user_id = player;
  SELECT * INTO got FROM public.activate_training_boost(player);
  first_until := got.training_until;
  SELECT * INTO got FROM public.activate_training_boost(player);
  ASSERT got.training_boosts = 0 AND got.training_until = first_until + interval '7 days',
    'boosts do not add up';

  -- The browser roles can never call them.
  ASSERT NOT EXISTS (
    SELECT 1 FROM unnest(ARRAY[
      'public.use_scout_report(uuid)', 'public.exchange_coins_for_item(uuid,text)',
      'public.claim_season_pass_coins(uuid)', 'public.activate_training_boost(uuid)'
    ]) AS signature, unnest(ARRAY['anon', 'authenticated']) AS role
    WHERE has_function_privilege(role, signature, 'EXECUTE')
  ), 'browser role can call a wallet function';
END;
$contract$;
ROLLBACK;
