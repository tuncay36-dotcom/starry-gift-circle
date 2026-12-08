CREATE OR REPLACE FUNCTION public.register_game_player(_id bigint, _name text, _username text, _ref bigint DEFAULT NULL::bigint)
RETURNS void LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE fresh boolean;
BEGIN
  INSERT INTO public.players(telegram_id,first_name,username) VALUES(_id,_name,_username) ON CONFLICT DO NOTHING;
  fresh:=FOUND;
  UPDATE public.players SET first_name=_name,username=_username WHERE telegram_id=_id;
  IF fresh AND _ref IS NOT NULL AND _ref<>_id THEN
    PERFORM 1 FROM public.players WHERE telegram_id=_ref FOR UPDATE;
    IF FOUND THEN INSERT INTO public.referrals(invitee_id,inviter_id) VALUES(_id,_ref); END IF;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.game_action(_player bigint, _id uuid, _action text, _count integer DEFAULT 0, _roll integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE p public.players; old jsonb; result jsonb; reward integer:=0; label text; idx integer; multiplier integer;
BEGIN
  SELECT * INTO p FROM public.players WHERE telegram_id=_player FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
  SELECT a.result INTO old FROM public.game_actions a WHERE a.id=_id AND a.player_id=_player;
  IF FOUND THEN RETURN old; END IF;
  IF _action='tap' THEN
    IF _count<1 OR _count>90 THEN RAISE EXCEPTION 'Invalid tap count'; END IF;
    IF EXISTS(SELECT 1 FROM public.game_actions WHERE player_id=_player AND result->>'action'='tap' AND created_at>now()-interval '1 second') THEN RAISE EXCEPTION 'Tap batch too soon'; END IF;
    multiplier:=CASE WHEN p.permanent_xp_boost THEN 3 WHEN p.vip OR p.boost_until>now() THEN 2 ELSE 1 END;
    reward:=_count*multiplier;
    result:=jsonb_build_object('action','tap','xp',reward);
  ELSIF _action='checkin' THEN
    IF p.last_checkin=CURRENT_DATE THEN RAISE EXCEPTION 'Already claimed today'; END IF;
    p.streak:=CASE WHEN p.last_checkin=CURRENT_DATE-1 THEN (p.streak%7)+1 ELSE 1 END;
    reward:=p.streak*100;
    UPDATE public.players SET last_checkin=CURRENT_DATE,streak=p.streak WHERE telegram_id=_player;
    result:=jsonb_build_object('action','checkin','xp',reward);
  ELSIF _action='spin' THEN
    IF p.last_free_spin IS DISTINCT FROM CURRENT_DATE THEN
      UPDATE public.players SET last_free_spin=CURRENT_DATE WHERE telegram_id=_player;
    ELSIF p.vip AND p.last_vip_spin IS DISTINCT FROM CURRENT_DATE THEN
      UPDATE public.players SET last_vip_spin=CURRENT_DATE WHERE telegram_id=_player;
    ELSIF p.paid_spins>0 THEN
      UPDATE public.players SET paid_spins=paid_spins-1 WHERE telegram_id=_player;
    ELSE RAISE EXCEPTION 'Buy another spin'; END IF;
    IF _roll<0 OR _roll>=10000 THEN RAISE EXCEPTION 'Invalid roll'; END IF;
    IF _roll<300 THEN idx:=2;label:='1 Star';UPDATE public.players SET balance=balance+1 WHERE telegram_id=_player;
    ELSIF _roll<500 THEN idx:=3;label:='2 Stars';UPDATE public.players SET balance=balance+2 WHERE telegram_id=_player;
    ELSIF _roll<4500 THEN idx:=0;label:='50 XP';reward:=50;
    ELSIF _roll<7500 THEN idx:=1;label:='150 XP';reward:=150;
    ELSIF _roll<9000 THEN idx:=4;label:='Try Again';
    ELSE idx:=5;label:='2x XP Boost';UPDATE public.players SET boost_until=now()+interval '1 hour' WHERE telegram_id=_player; END IF;
    result:=jsonb_build_object('action','spin','index',idx,'label',label,'xp',reward);
  ELSE RAISE EXCEPTION 'Unknown action'; END IF;
  IF reward>0 THEN PERFORM public.add_game_xp(_player,reward); END IF;
  INSERT INTO public.game_actions(id,player_id,result) VALUES(_id,_player,result);
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.settle_star_purchase(_id uuid, _charge text)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE p public.star_purchases;
BEGIN
  UPDATE public.star_purchases SET status='paid',charge_id=_charge WHERE id=_id AND status='pending' RETURNING * INTO p;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.admin_wallet SET balance=balance+p.amount WHERE id=1;
  IF p.product='vip' THEN
    UPDATE public.players SET vip=true WHERE telegram_id=p.player_id;
  ELSIF p.product='mega' THEN
    UPDATE public.players SET vip=true,paid_spins=paid_spins+15 WHERE telegram_id=p.player_id;
    PERFORM public.add_game_xp(p.player_id,10000);
  ELSE
    UPDATE public.players SET paid_spins=paid_spins+1 WHERE telegram_id=p.player_id;
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.review_usdt(_admin bigint, _id uuid, _approve boolean)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE r public.usdt_requests;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.game_admins WHERE telegram_id=_admin) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.usdt_requests SET status=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,reviewed_at=now() WHERE id=_id AND status='pending' RETURNING * INTO r;
  IF NOT FOUND THEN RETURN false; END IF;
  IF _approve THEN
    IF r.product='vip' THEN
      UPDATE public.players SET vip=true WHERE telegram_id=r.player_id;
    ELSE
      UPDATE public.players SET vip=true,paid_spins=paid_spins+15 WHERE telegram_id=r.player_id;
      PERFORM public.add_game_xp(r.player_id,10000);
    END IF;
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.claim_referral(_player bigint, _milestone integer)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE p public.players; qualified integer; claim public.referral_claims; xp_reward integer:=0;
BEGIN
  IF _milestone NOT IN (1,3,5,10) THEN RAISE EXCEPTION 'Invalid milestone'; END IF;
  SELECT * INTO p FROM public.players WHERE telegram_id=_player FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
  SELECT count(*) INTO qualified FROM public.referrals r JOIN public.players invited ON invited.telegram_id=r.invitee_id WHERE r.inviter_id=_player AND (invited.vip OR invited.xp>=1000);
  IF qualified<_milestone THEN RAISE EXCEPTION 'You need % qualified referrals', _milestone; END IF;
  INSERT INTO public.referral_claims(inviter_id,milestone) VALUES(_player,_milestone) ON CONFLICT DO NOTHING RETURNING * INTO claim;
  IF NOT FOUND THEN RAISE EXCEPTION 'Milestone already claimed'; END IF;
  IF _milestone=1 THEN UPDATE public.players SET paid_spins=paid_spins+2 WHERE telegram_id=_player; xp_reward:=500;
  ELSIF _milestone=3 THEN UPDATE public.players SET paid_spins=paid_spins+5,pool_multiplier=greatest(pool_multiplier,1.5) WHERE telegram_id=_player; xp_reward:=2000;
  ELSIF _milestone=5 THEN UPDATE public.players SET balance=balance+10,pool_multiplier=greatest(pool_multiplier,2) WHERE telegram_id=_player;
  ELSE UPDATE public.players SET balance=balance+25,permanent_xp_boost=true WHERE telegram_id=_player; END IF;
  IF xp_reward>0 THEN PERFORM public.add_game_xp(_player,xp_reward); END IF;
  RETURN jsonb_build_object('milestone',_milestone,'xp',xp_reward,'qualified',qualified);
END $$;

CREATE OR REPLACE FUNCTION public.request_withdrawal(_player bigint, _amount integer, _method text, _destination text)
RETURNS uuid LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE p public.players; created uuid;
BEGIN
  IF _amount<100 THEN RAISE EXCEPTION 'Minimum withdrawal is 100 Stars'; END IF;
  IF _method NOT IN ('usdt_ton','usdt_trc20','telegram_stars') THEN RAISE EXCEPTION 'Invalid payout method'; END IF;
  IF length(trim(_destination))<3 OR length(_destination)>160 THEN RAISE EXCEPTION 'Enter a valid destination'; END IF;
  SELECT * INTO p FROM public.players WHERE telegram_id=_player FOR UPDATE;
  IF NOT FOUND OR NOT p.vip THEN RAISE EXCEPTION 'VIP is required'; END IF;
  IF p.balance<_amount THEN RAISE EXCEPTION 'Insufficient Stars balance'; END IF;
  UPDATE public.players SET balance=balance-_amount WHERE telegram_id=_player;
  INSERT INTO public.withdrawals(player_id,amount,method,destination) VALUES(_player,_amount,_method,trim(_destination)) RETURNING id INTO created;
  RETURN created;
END $$;

CREATE OR REPLACE FUNCTION public.review_withdrawal(_admin bigint, _id uuid, _paid boolean)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE r public.withdrawals;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.game_admins WHERE telegram_id=_admin) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.withdrawals SET status=CASE WHEN _paid THEN 'paid' ELSE 'rejected' END,reviewed_at=now() WHERE id=_id AND status='pending' RETURNING * INTO r;
  IF NOT FOUND THEN RETURN false; END IF;
  IF NOT _paid THEN UPDATE public.players SET balance=balance+r.amount WHERE telegram_id=r.player_id; END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.review_task(_admin bigint, _id uuid, _approve boolean)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE s public.task_submissions; t public.youtube_tasks;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.game_admins WHERE telegram_id=_admin) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.task_submissions SET status=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,reviewed_at=now() WHERE id=_id AND status='pending' RETURNING * INTO s;
  IF NOT FOUND THEN RETURN false; END IF;
  IF _approve THEN
    SELECT * INTO t FROM public.youtube_tasks WHERE id=s.task_id;
    IF t.reward_type='xp' THEN PERFORM public.add_game_xp(s.player_id,t.reward_amount);
    ELSE UPDATE public.players SET paid_spins=paid_spins+t.reward_amount WHERE telegram_id=s.player_id; END IF;
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.review_campaign(_admin bigint, _id uuid, _approve boolean)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE c public.ad_campaigns;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.game_admins WHERE telegram_id=_admin) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.ad_campaigns SET status=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,reviewed_at=now() WHERE id=_id AND status='pending' RETURNING * INTO c;
  IF NOT FOUND THEN RETURN false; END IF;
  IF _approve THEN
    INSERT INTO public.youtube_tasks(campaign_id,title,url,reward_type,reward_amount) VALUES(c.id,'Watch & Subscribe',c.youtube_url,'spin',1) ON CONFLICT (campaign_id) DO NOTHING;
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.weekly_pool_status()
RETURNS TABLE(stars numeric, ends_at timestamptz) LANGUAGE sql STABLE SET search_path TO 'public' AS $$
WITH bounds AS (
  SELECT date_trunc('week',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AS start_at
), revenue AS (
  SELECT sp.amount::numeric AS amount FROM public.star_purchases sp,bounds b WHERE sp.status='paid' AND sp.created_at>=b.start_at
  UNION ALL
  SELECT g.fee::numeric AS amount FROM public.gifts g,bounds b WHERE g.status='paid' AND g.paid_at>=b.start_at
)
SELECT COALESCE(sum(revenue.amount)*0.4,0),bounds.start_at+interval '7 days' FROM bounds LEFT JOIN revenue ON true GROUP BY bounds.start_at;
$$;
