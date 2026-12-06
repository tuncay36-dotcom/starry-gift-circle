ALTER TABLE public.players ADD COLUMN xp bigint NOT NULL DEFAULT 0, ADD COLUMN vip boolean NOT NULL DEFAULT false, ADD COLUMN boost_until timestamptz, ADD COLUMN last_free_spin date, ADD COLUMN paid_spins integer NOT NULL DEFAULT 0, ADD COLUMN last_checkin date, ADD COLUMN streak integer NOT NULL DEFAULT 0;
CREATE TABLE public.game_admins (telegram_id bigint PRIMARY KEY);
GRANT ALL ON public.game_admins TO service_role;
ALTER TABLE public.game_admins ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.referrals (invitee_id bigint PRIMARY KEY REFERENCES public.players(telegram_id), inviter_id bigint NOT NULL REFERENCES public.players(telegram_id), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.referrals TO service_role;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
CREATE INDEX referrals_inviter_idx ON public.referrals(inviter_id);
CREATE TABLE public.xp_events (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id bigint NOT NULL REFERENCES public.players(telegram_id), amount integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.xp_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.xp_events_id_seq TO service_role;
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX xp_events_player_date_idx ON public.xp_events(player_id,created_at DESC);
CREATE INDEX xp_events_date_idx ON public.xp_events(created_at DESC);
CREATE TABLE public.usdt_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), player_id bigint NOT NULL REFERENCES public.players(telegram_id), product text NOT NULL CHECK(product IN ('vip','mega')), txid text NOT NULL UNIQUE CHECK(txid ~ '^[a-fA-F0-9]{64}$'), status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz);
GRANT ALL ON public.usdt_requests TO service_role;
ALTER TABLE public.usdt_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX usdt_requests_player_idx ON public.usdt_requests(player_id,created_at DESC);
CREATE INDEX usdt_requests_status_idx ON public.usdt_requests(status,created_at);
CREATE TABLE public.star_purchases (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), player_id bigint NOT NULL REFERENCES public.players(telegram_id), product text NOT NULL CHECK(product IN ('vip','spin')), amount integer NOT NULL, status text NOT NULL DEFAULT 'pending', charge_id text UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.star_purchases TO service_role;
ALTER TABLE public.star_purchases ENABLE ROW LEVEL SECURITY;
CREATE INDEX star_purchases_player_idx ON public.star_purchases(player_id,created_at DESC);
CREATE TABLE public.game_actions (id uuid PRIMARY KEY, player_id bigint NOT NULL REFERENCES public.players(telegram_id), result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.game_actions TO service_role;
ALTER TABLE public.game_actions ENABLE ROW LEVEL SECURITY;
CREATE INDEX game_actions_player_idx ON public.game_actions(player_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.add_game_xp(_player bigint,_amount integer) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$ BEGIN UPDATE public.players SET xp=xp+_amount WHERE telegram_id=_player; INSERT INTO public.xp_events(player_id,amount) VALUES(_player,_amount); END $$;
REVOKE ALL ON FUNCTION public.add_game_xp(bigint,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.add_game_xp(bigint,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.register_game_player(_id bigint,_name text,_username text,_ref bigint DEFAULT NULL) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$ DECLARE fresh boolean; n integer; BEGIN
 INSERT INTO public.players(telegram_id,first_name,username) VALUES(_id,_name,_username) ON CONFLICT DO NOTHING; fresh:=FOUND;
 UPDATE public.players SET first_name=_name,username=_username WHERE telegram_id=_id;
 IF fresh AND _ref IS NOT NULL AND _ref<>_id THEN
 PERFORM 1 FROM public.players WHERE telegram_id=_ref FOR UPDATE;
 IF FOUND THEN INSERT INTO public.referrals(invitee_id,inviter_id) VALUES(_id,_ref); SELECT count(*) INTO n FROM public.referrals WHERE inviter_id=_ref;
 IF n%3=0 THEN UPDATE public.players SET balance=balance+1 WHERE telegram_id=_ref; PERFORM public.add_game_xp(_ref,500); END IF; END IF; END IF; END $$;
REVOKE ALL ON FUNCTION public.register_game_player(bigint,text,text,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.register_game_player(bigint,text,text,bigint) TO service_role;
CREATE OR REPLACE FUNCTION public.game_action(_player bigint,_id uuid,_action text,_count integer DEFAULT 0,_roll integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE p public.players; old jsonb; result jsonb; reward integer:=0; label text; idx integer; BEGIN
 SELECT * INTO p FROM public.players WHERE telegram_id=_player FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
 SELECT a.result INTO old FROM public.game_actions a WHERE a.id=_id AND a.player_id=_player; IF FOUND THEN RETURN old; END IF;
 IF _action='tap' THEN
 IF _count<1 OR _count>90 THEN RAISE EXCEPTION 'Invalid tap count'; END IF;
 IF EXISTS(SELECT 1 FROM public.game_actions WHERE player_id=_player AND result->>'action'='tap' AND created_at>now()-interval '2.5 seconds') THEN RAISE EXCEPTION 'Tap batch too soon'; END IF;
 reward:=_count * CASE WHEN p.vip OR p.boost_until>now() THEN 2 ELSE 1 END; result:=jsonb_build_object('action','tap','xp',reward);
 ELSIF _action='checkin' THEN
 IF p.last_checkin=CURRENT_DATE THEN RAISE EXCEPTION 'Already claimed today'; END IF;
 p.streak:=CASE WHEN p.last_checkin=CURRENT_DATE-1 THEN (p.streak%7)+1 ELSE 1 END;
 reward:=p.streak*100; UPDATE public.players SET last_checkin=CURRENT_DATE,streak=p.streak WHERE telegram_id=_player; result:=jsonb_build_object('action','checkin','xp',reward);
 ELSIF _action='spin' THEN
 IF p.last_free_spin IS DISTINCT FROM CURRENT_DATE THEN UPDATE public.players SET last_free_spin=CURRENT_DATE WHERE telegram_id=_player;
 ELSIF p.paid_spins>0 THEN UPDATE public.players SET paid_spins=paid_spins-1 WHERE telegram_id=_player;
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
 INSERT INTO public.game_actions(id,player_id,result) VALUES(_id,_player,result); RETURN result; END $$;
REVOKE ALL ON FUNCTION public.game_action(bigint,uuid,text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.game_action(bigint,uuid,text,integer,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.settle_star_purchase(_id uuid,_charge text) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$ DECLARE p public.star_purchases; BEGIN
 UPDATE public.star_purchases SET status='paid',charge_id=_charge WHERE id=_id AND status='pending' RETURNING * INTO p; IF NOT FOUND THEN RETURN false; END IF;
 UPDATE public.admin_wallet SET balance=balance+p.amount WHERE id=1;
 IF p.product='vip' THEN UPDATE public.players SET vip=true WHERE telegram_id=p.player_id; PERFORM public.add_game_xp(p.player_id,1000);
 ELSE UPDATE public.players SET paid_spins=paid_spins+1 WHERE telegram_id=p.player_id; END IF; RETURN true; END $$;
REVOKE ALL ON FUNCTION public.settle_star_purchase(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.settle_star_purchase(uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.review_usdt(_admin bigint,_id uuid,_approve boolean) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$ DECLARE r public.usdt_requests; BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.game_admins WHERE telegram_id=_admin) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 UPDATE public.usdt_requests SET status=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,reviewed_at=now() WHERE id=_id AND status='pending' RETURNING * INTO r;
 IF NOT FOUND THEN RETURN false; END IF;
 IF _approve THEN IF r.product='vip' THEN UPDATE public.players SET vip=true WHERE telegram_id=r.player_id; PERFORM public.add_game_xp(r.player_id,1000); ELSE PERFORM public.add_game_xp(r.player_id,10000); END IF; END IF; RETURN true; END $$;
REVOKE ALL ON FUNCTION public.review_usdt(bigint,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.review_usdt(bigint,uuid,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.weekly_leaders() RETURNS TABLE(player_id bigint,first_name text,xp bigint) LANGUAGE sql SET search_path=public AS $$ SELECT p.telegram_id,p.first_name,sum(e.amount)::bigint FROM public.xp_events e JOIN public.players p ON p.telegram_id=e.player_id WHERE e.created_at>=date_trunc('week',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' GROUP BY p.telegram_id,p.first_name ORDER BY sum(e.amount) DESC,p.telegram_id LIMIT 3 $$;
REVOKE ALL ON FUNCTION public.weekly_leaders() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.weekly_leaders() TO service_role;