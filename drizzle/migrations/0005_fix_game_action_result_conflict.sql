CREATE OR REPLACE FUNCTION public.game_action(_player bigint, _id uuid, _action text, _count integer DEFAULT 0, _roll integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE p public.players; previous_result jsonb; action_result jsonb; reward integer:=0; label text; idx integer; multiplier integer;
BEGIN
  SELECT * INTO p FROM public.players WHERE telegram_id=_player FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
  SELECT a.result INTO previous_result FROM public.game_actions a WHERE a.id=_id AND a.player_id=_player;
  IF FOUND THEN RETURN previous_result; END IF;
  IF _action='tap' THEN
    IF _count<1 OR _count>90 THEN RAISE EXCEPTION 'Invalid tap count'; END IF;
    IF EXISTS(SELECT 1 FROM public.game_actions WHERE player_id=_player AND result->>'action'='tap' AND created_at>now()-interval '1 second') THEN RAISE EXCEPTION 'Tap batch too soon'; END IF;
    multiplier:=CASE WHEN p.permanent_xp_boost THEN 3 WHEN p.vip OR p.boost_until>now() THEN 2 ELSE 1 END;
    reward:=_count*multiplier;
    action_result:=jsonb_build_object('action','tap','xp',reward);
  ELSIF _action='checkin' THEN
    IF p.last_checkin=CURRENT_DATE THEN RAISE EXCEPTION 'Already claimed today'; END IF;
    p.streak:=CASE WHEN p.last_checkin=CURRENT_DATE-1 THEN (p.streak%7)+1 ELSE 1 END;
    reward:=p.streak*100;
    UPDATE public.players SET last_checkin=CURRENT_DATE,streak=p.streak WHERE telegram_id=_player;
    action_result:=jsonb_build_object('action','checkin','xp',reward);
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
    action_result:=jsonb_build_object('action','spin','index',idx,'label',label,'xp',reward);
  ELSE RAISE EXCEPTION 'Unknown action'; END IF;
  IF reward>0 THEN PERFORM public.add_game_xp(_player,reward); END IF;
  INSERT INTO public.game_actions(id,player_id,result) VALUES(_id,_player,action_result);
  RETURN action_result;
END $$;
