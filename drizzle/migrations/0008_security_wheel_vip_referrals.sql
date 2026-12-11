-- 1. Track cumulative AdsGram watches for referral qualification and enforce daily 20-ad cap at table level
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS total_ads_watched integer NOT NULL DEFAULT 0 CHECK (total_ads_watched >= 0);
UPDATE public.players SET total_ads_watched = GREATEST(total_ads_watched, ads_watched_today);
ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_ads_watched_today_check;
ALTER TABLE public.players ADD CONSTRAINT players_ads_watched_today_check CHECK (ads_watched_today >= 0 AND ads_watched_today <= 20);

-- 2. Update game_action: treasury-safe wheel payouts (0.10 / 0.25 Stars) and strict UTC 20/day ad cap
CREATE OR REPLACE FUNCTION public.game_action(_player bigint, _id uuid, _action text, _count integer DEFAULT 0, _roll integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  p public.players;
  previous_result jsonb;
  action_result jsonb;
  reward integer := 0;
  label text;
  idx integer;
  multiplier integer;
  utc_today date := (now() AT TIME ZONE 'UTC')::date;
  watched_today integer;
  today_action_ads integer;
BEGIN
  SELECT * INTO p FROM public.players WHERE telegram_id = _player FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
  SELECT a.result INTO previous_result FROM public.game_actions a WHERE a.id = _id AND a.player_id = _player;
  IF FOUND THEN RETURN previous_result; END IF;

  IF _action = 'tap' THEN
    IF _count < 1 OR _count > 90 THEN RAISE EXCEPTION 'Invalid tap count'; END IF;
    IF EXISTS(SELECT 1 FROM public.game_actions WHERE player_id = _player AND result->>'action' = 'tap' AND created_at > now() - interval '1 second') THEN
      RAISE EXCEPTION 'Tap batch too soon';
    END IF;
    multiplier := CASE WHEN p.permanent_xp_boost THEN 3 WHEN p.vip OR p.boost_until > now() THEN 2 ELSE 1 END;
    reward := _count * multiplier;
    action_result := jsonb_build_object('action', 'tap', 'xp', reward);
  ELSIF _action = 'checkin' THEN
    IF p.last_checkin = utc_today THEN RAISE EXCEPTION 'Already claimed today'; END IF;
    p.streak := CASE WHEN p.last_checkin = utc_today - 1 THEN (p.streak % 7) + 1 ELSE 1 END;
    reward := p.streak * 100;
    UPDATE public.players SET last_checkin = utc_today, streak = p.streak WHERE telegram_id = _player;
    action_result := jsonb_build_object('action', 'checkin', 'xp', reward);
  ELSIF _action = 'spin' THEN
    IF p.last_free_spin IS DISTINCT FROM utc_today THEN
      UPDATE public.players SET last_free_spin = utc_today WHERE telegram_id = _player;
    ELSIF p.vip AND p.last_vip_spin IS DISTINCT FROM utc_today THEN
      UPDATE public.players SET last_vip_spin = utc_today WHERE telegram_id = _player;
    ELSIF p.paid_spins > 0 THEN
      UPDATE public.players SET paid_spins = paid_spins - 1 WHERE telegram_id = _player;
    ELSE
      RAISE EXCEPTION 'Buy another spin';
    END IF;
    IF _roll < 0 OR _roll >= 10000 THEN RAISE EXCEPTION 'Invalid roll'; END IF;
    IF _roll < 300 THEN
      idx := 2;
      label := '0.10 Stars';
      UPDATE public.players SET balance = round((balance + 0.10)::numeric, 2) WHERE telegram_id = _player;
    ELSIF _roll < 500 THEN
      idx := 3;
      label := '0.25 Stars';
      UPDATE public.players SET balance = round((balance + 0.25)::numeric, 2) WHERE telegram_id = _player;
    ELSIF _roll < 4500 THEN idx := 0; label := '50 XP'; reward := 50;
    ELSIF _roll < 7500 THEN idx := 1; label := '150 XP'; reward := 150;
    ELSIF _roll < 9000 THEN idx := 4; label := 'Try Again';
    ELSE
      idx := 5;
      label := '2x XP Boost';
      UPDATE public.players SET boost_until = now() + interval '1 hour' WHERE telegram_id = _player;
    END IF;
    action_result := jsonb_build_object('action', 'spin', 'index', idx, 'label', label, 'xp', reward);
  ELSIF _action = 'watch_ad' THEN
    watched_today := CASE WHEN p.ads_watched_date IS DISTINCT FROM utc_today THEN 0 ELSE p.ads_watched_today END;
    SELECT count(*) INTO today_action_ads
    FROM public.game_actions
    WHERE player_id = _player
      AND result->>'action' = 'watch_ad'
      AND (created_at AT TIME ZONE 'UTC')::date = utc_today;
    IF watched_today >= 20 OR today_action_ads >= 20 THEN
      RAISE EXCEPTION 'Daily ad limit reached (20/20)';
    END IF;
    UPDATE public.players
    SET ads_watched_today = watched_today + 1,
        ads_watched_date = utc_today,
        total_ads_watched = p.total_ads_watched + 1,
        balance = round((balance + 0.05)::numeric, 2)
    WHERE telegram_id = _player;
    action_result := jsonb_build_object('action', 'watch_ad', 'xp', 0, 'stars', 0.05, 'adsWatchedToday', watched_today + 1);
  ELSE
    RAISE EXCEPTION 'Unknown action';
  END IF;

  IF reward > 0 THEN PERFORM public.add_game_xp(_player, reward); END IF;
  INSERT INTO public.game_actions(id, player_id, result) VALUES(_id, _player, action_result);
  RETURN action_result;
END $$;
REVOKE ALL ON FUNCTION public.game_action(bigint, uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.game_action(bigint, uuid, text, integer, integer) TO service_role;

-- 3. Require >= 5 AdsGram ad watches for a referral to count as qualified (anti-fake-invite protection)
CREATE OR REPLACE FUNCTION public.claim_referral(_player bigint, _milestone integer)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  p public.players;
  qualified integer;
  claim public.referral_claims;
  xp_reward integer := 0;
BEGIN
  IF _milestone NOT IN (1,3,5,10) THEN RAISE EXCEPTION 'Invalid milestone'; END IF;
  SELECT * INTO p FROM public.players WHERE telegram_id = _player FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
  SELECT count(*) INTO qualified
  FROM public.referrals r
  JOIN public.players invited ON invited.telegram_id = r.invitee_id
  WHERE r.inviter_id = _player
    AND invited.total_ads_watched >= 5
    AND (invited.vip OR invited.xp >= 1000);
  IF qualified < _milestone THEN RAISE EXCEPTION 'You need % qualified referrals', _milestone; END IF;
  INSERT INTO public.referral_claims(inviter_id, milestone) VALUES(_player, _milestone) ON CONFLICT DO NOTHING RETURNING * INTO claim;
  IF NOT FOUND THEN RAISE EXCEPTION 'Milestone already claimed'; END IF;
  IF _milestone = 1 THEN UPDATE public.players SET paid_spins = paid_spins + 2 WHERE telegram_id = _player; xp_reward := 500;
  ELSIF _milestone = 3 THEN UPDATE public.players SET paid_spins = paid_spins + 5, pool_multiplier = greatest(pool_multiplier, 1.5) WHERE telegram_id = _player; xp_reward := 2000;
  ELSIF _milestone = 5 THEN UPDATE public.players SET balance = round((balance + 10)::numeric, 2), pool_multiplier = greatest(pool_multiplier, 2) WHERE telegram_id = _player;
  ELSE UPDATE public.players SET balance = round((balance + 25)::numeric, 2), permanent_xp_boost = true WHERE telegram_id = _player; END IF;
  IF xp_reward > 0 THEN PERFORM public.add_game_xp(_player, xp_reward); END IF;
  RETURN jsonb_build_object('milestone', _milestone, 'xp', xp_reward, 'qualified', qualified);
END $$;
REVOKE ALL ON FUNCTION public.claim_referral(bigint, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_referral(bigint, integer) TO service_role;

-- 4. Require >= 3 qualified referrals (each with >= 5 AdsGram watches) and guarantee manual 'pending' withdrawal review
CREATE OR REPLACE FUNCTION public.request_withdrawal(_player bigint, _amount numeric, _method text, _destination text)
RETURNS uuid LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  p public.players;
  created uuid;
  clean_amount numeric(12,2);
  qualified integer;
BEGIN
  clean_amount := round(_amount::numeric, 2);
  IF clean_amount <> _amount::numeric THEN RAISE EXCEPTION 'Amount supports up to 2 decimal places'; END IF;
  IF clean_amount < 25 THEN RAISE EXCEPTION 'Minimum withdrawal is 25 Stars'; END IF;
  IF _method NOT IN ('usdt_ton','usdt_trc20','telegram_stars') THEN RAISE EXCEPTION 'Invalid payout method'; END IF;
  IF length(trim(_destination)) < 3 OR length(_destination) > 160 THEN RAISE EXCEPTION 'Enter a valid destination'; END IF;

  SELECT * INTO p FROM public.players WHERE telegram_id = _player FOR UPDATE;
  IF NOT FOUND OR NOT p.vip THEN RAISE EXCEPTION 'VIP is required'; END IF;

  SELECT count(*) INTO qualified
  FROM public.referrals r
  JOIN public.players invited ON invited.telegram_id = r.invitee_id
  WHERE r.inviter_id = _player
    AND invited.total_ads_watched >= 5
    AND (invited.vip OR invited.xp >= 1000);
  IF qualified < 3 THEN
    RAISE EXCEPTION 'At least 3 qualified referrals are required to withdraw';
  END IF;

  IF p.balance < clean_amount THEN RAISE EXCEPTION 'Insufficient Stars balance'; END IF;
  UPDATE public.players SET balance = round((balance - clean_amount)::numeric, 2) WHERE telegram_id = _player;
  INSERT INTO public.withdrawals(player_id, amount, method, destination, status)
  VALUES(_player, clean_amount, _method, trim(_destination), 'pending')
  RETURNING id INTO created;
  RETURN created;
END $$;
REVOKE ALL ON FUNCTION public.request_withdrawal(bigint, numeric, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(bigint, numeric, text, text) TO service_role;
