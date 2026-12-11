-- 1. Support 2-decimal Stars balance and daily ad tracking on players
ALTER TABLE public.players DROP COLUMN IF EXISTS stars_balance;
ALTER TABLE public.players ALTER COLUMN balance TYPE numeric(12,2) USING round(balance::numeric, 2);
ALTER TABLE public.players ALTER COLUMN balance SET DEFAULT 0;
ALTER TABLE public.players ADD COLUMN stars_balance numeric(12,2) GENERATED ALWAYS AS (balance) STORED;
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS ads_watched_today integer NOT NULL DEFAULT 0;
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS ads_watched_date date;

-- 2. Support decimal withdrawals with minimum 25 Stars
ALTER TABLE public.withdrawals DROP CONSTRAINT IF EXISTS withdrawals_amount_check;
ALTER TABLE public.withdrawals ALTER COLUMN amount TYPE numeric(12,2) USING round(amount::numeric, 2);
ALTER TABLE public.withdrawals ADD CONSTRAINT withdrawals_amount_check CHECK (amount >= 25);

-- 3. Update YouTube tasks to reward +0.50 Stars
ALTER TABLE public.youtube_tasks DROP CONSTRAINT IF EXISTS youtube_tasks_reward_type_check;
ALTER TABLE public.youtube_tasks ADD CONSTRAINT youtube_tasks_reward_type_check CHECK (reward_type IN ('xp','spin','stars'));
ALTER TABLE public.youtube_tasks DROP CONSTRAINT IF EXISTS youtube_tasks_reward_amount_check;
ALTER TABLE public.youtube_tasks ALTER COLUMN reward_amount TYPE numeric(12,2) USING round(reward_amount::numeric, 2);
ALTER TABLE public.youtube_tasks ADD CONSTRAINT youtube_tasks_reward_amount_check CHECK (reward_amount > 0);
UPDATE public.youtube_tasks SET reward_type = 'stars', reward_amount = 0.50;

-- 4. One-time social task claims (Instagram & TikTok: +0.25 Stars each)
CREATE TABLE IF NOT EXISTS public.social_task_claims (
  player_id bigint NOT NULL REFERENCES public.players(telegram_id) ON DELETE CASCADE,
  task_id text NOT NULL CHECK (task_id IN ('instagram','tiktok')),
  reward_stars numeric(12,2) NOT NULL CHECK (reward_stars > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, task_id)
);
GRANT ALL ON public.social_task_claims TO service_role;
ALTER TABLE public.social_task_claims ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_social_task(_player bigint, _task_id text)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  p public.players;
  claimed public.social_task_claims;
  reward numeric(12,2) := 0.25;
BEGIN
  IF _task_id NOT IN ('instagram','tiktok') THEN
    RAISE EXCEPTION 'Unknown social task';
  END IF;
  SELECT * INTO p FROM public.players WHERE telegram_id = _player FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Player not found';
  END IF;
  INSERT INTO public.social_task_claims(player_id, task_id, reward_stars)
  VALUES (_player, _task_id, reward)
  ON CONFLICT DO NOTHING
  RETURNING * INTO claimed;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task already completed';
  END IF;
  UPDATE public.players
  SET balance = round((balance + reward)::numeric, 2)
  WHERE telegram_id = _player;
  RETURN jsonb_build_object('taskId', _task_id, 'stars', reward);
END $$;
REVOKE ALL ON FUNCTION public.claim_social_task(bigint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_social_task(bigint, text) TO service_role;

-- 5. Update game_action to include watch_ad (+0.05 Stars, max 20/day UTC)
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
  watched_today integer;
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
    IF p.last_checkin = CURRENT_DATE THEN RAISE EXCEPTION 'Already claimed today'; END IF;
    p.streak := CASE WHEN p.last_checkin = CURRENT_DATE - 1 THEN (p.streak % 7) + 1 ELSE 1 END;
    reward := p.streak * 100;
    UPDATE public.players SET last_checkin = CURRENT_DATE, streak = p.streak WHERE telegram_id = _player;
    action_result := jsonb_build_object('action', 'checkin', 'xp', reward);
  ELSIF _action = 'spin' THEN
    IF p.last_free_spin IS DISTINCT FROM CURRENT_DATE THEN
      UPDATE public.players SET last_free_spin = CURRENT_DATE WHERE telegram_id = _player;
    ELSIF p.vip AND p.last_vip_spin IS DISTINCT FROM CURRENT_DATE THEN
      UPDATE public.players SET last_vip_spin = CURRENT_DATE WHERE telegram_id = _player;
    ELSIF p.paid_spins > 0 THEN
      UPDATE public.players SET paid_spins = paid_spins - 1 WHERE telegram_id = _player;
    ELSE
      RAISE EXCEPTION 'Buy another spin';
    END IF;
    IF _roll < 0 OR _roll >= 10000 THEN RAISE EXCEPTION 'Invalid roll'; END IF;
    IF _roll < 300 THEN idx := 2; label := '1 Star'; UPDATE public.players SET balance = round((balance + 1)::numeric, 2) WHERE telegram_id = _player;
    ELSIF _roll < 500 THEN idx := 3; label := '2 Stars'; UPDATE public.players SET balance = round((balance + 2)::numeric, 2) WHERE telegram_id = _player;
    ELSIF _roll < 4500 THEN idx := 0; label := '50 XP'; reward := 50;
    ELSIF _roll < 7500 THEN idx := 1; label := '150 XP'; reward := 150;
    ELSIF _roll < 9000 THEN idx := 4; label := 'Try Again';
    ELSE idx := 5; label := '2x XP Boost'; UPDATE public.players SET boost_until = now() + interval '1 hour' WHERE telegram_id = _player; END IF;
    action_result := jsonb_build_object('action', 'spin', 'index', idx, 'label', label, 'xp', reward);
  ELSIF _action = 'watch_ad' THEN
    watched_today := CASE WHEN p.ads_watched_date IS DISTINCT FROM CURRENT_DATE THEN 0 ELSE p.ads_watched_today END;
    IF watched_today >= 20 THEN
      RAISE EXCEPTION 'Daily ad limit reached (20/20)';
    END IF;
    UPDATE public.players
    SET ads_watched_today = watched_today + 1,
        ads_watched_date = CURRENT_DATE,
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

-- 6. Update request_withdrawal: min 25 Stars, decimal amount, VIP + min 3 active referrals
DROP FUNCTION IF EXISTS public.request_withdrawal(bigint, integer, text, text);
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
  WHERE r.inviter_id = _player AND (invited.vip OR invited.xp >= 1000);
  IF qualified < 3 THEN
    RAISE EXCEPTION 'At least 3 active referrals are required to withdraw';
  END IF;

  IF p.balance < clean_amount THEN RAISE EXCEPTION 'Insufficient Stars balance'; END IF;
  UPDATE public.players SET balance = round((balance - clean_amount)::numeric, 2) WHERE telegram_id = _player;
  INSERT INTO public.withdrawals(player_id, amount, method, destination)
  VALUES(_player, clean_amount, _method, trim(_destination))
  RETURNING id INTO created;
  RETURN created;
END $$;
REVOKE ALL ON FUNCTION public.request_withdrawal(bigint, numeric, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(bigint, numeric, text, text) TO service_role;

-- 7. Update review_withdrawal, review_task, and review_campaign for decimal Stars
CREATE OR REPLACE FUNCTION public.review_withdrawal(_admin bigint, _id uuid, _paid boolean)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE r public.withdrawals;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.game_admins WHERE telegram_id = _admin) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.withdrawals SET status = CASE WHEN _paid THEN 'paid' ELSE 'rejected' END, reviewed_at = now() WHERE id = _id AND status = 'pending' RETURNING * INTO r;
  IF NOT FOUND THEN RETURN false; END IF;
  IF NOT _paid THEN
    UPDATE public.players SET balance = round((balance + r.amount)::numeric, 2) WHERE telegram_id = r.player_id;
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.review_task(_admin bigint, _id uuid, _approve boolean)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE s public.task_submissions; t public.youtube_tasks;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.game_admins WHERE telegram_id = _admin) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.task_submissions SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, reviewed_at = now() WHERE id = _id AND status = 'pending' RETURNING * INTO s;
  IF NOT FOUND THEN RETURN false; END IF;
  IF _approve THEN
    SELECT * INTO t FROM public.youtube_tasks WHERE id = s.task_id;
    IF t.reward_type = 'xp' THEN
      PERFORM public.add_game_xp(s.player_id, t.reward_amount::integer);
    ELSIF t.reward_type = 'stars' THEN
      UPDATE public.players SET balance = round((balance + t.reward_amount)::numeric, 2) WHERE telegram_id = s.player_id;
    ELSE
      UPDATE public.players SET paid_spins = paid_spins + t.reward_amount::integer WHERE telegram_id = s.player_id;
    END IF;
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.review_campaign(_admin bigint, _id uuid, _approve boolean)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE c public.ad_campaigns;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.game_admins WHERE telegram_id = _admin) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.ad_campaigns SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, reviewed_at = now() WHERE id = _id AND status = 'pending' RETURNING * INTO c;
  IF NOT FOUND THEN RETURN false; END IF;
  IF _approve THEN
    INSERT INTO public.youtube_tasks(campaign_id, title, url, reward_type, reward_amount)
    VALUES(c.id, 'Watch & Subscribe', c.youtube_url, 'stars', 0.50)
    ON CONFLICT (campaign_id) DO NOTHING;
  END IF;
  RETURN true;
END $$;
