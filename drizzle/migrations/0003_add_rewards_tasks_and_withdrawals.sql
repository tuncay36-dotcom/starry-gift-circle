CREATE TABLE public.referral_claims (
  inviter_id bigint NOT NULL REFERENCES public.players(telegram_id) ON DELETE CASCADE,
  milestone integer NOT NULL CHECK (milestone IN (1,3,5,10)),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (inviter_id, milestone)
);
GRANT ALL ON public.referral_claims TO service_role;
ALTER TABLE public.referral_claims ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ad_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id bigint NOT NULL REFERENCES public.players(telegram_id) ON DELETE CASCADE,
  youtube_url text NOT NULL,
  package_size integer NOT NULL DEFAULT 100 CHECK (package_size = 100),
  payment_method text NOT NULL CHECK (payment_method IN ('stars','usdt')),
  price_stars integer NOT NULL DEFAULT 250,
  price_usdt numeric NOT NULL DEFAULT 5,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
GRANT ALL ON public.ad_campaigns TO service_role;
ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.youtube_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid UNIQUE REFERENCES public.ad_campaigns(id) ON DELETE CASCADE,
  title text NOT NULL,
  url text NOT NULL,
  reward_type text NOT NULL CHECK (reward_type IN ('xp','spin')),
  reward_amount integer NOT NULL CHECK (reward_amount > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.youtube_tasks TO service_role;
ALTER TABLE public.youtube_tasks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.task_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.youtube_tasks(id) ON DELETE CASCADE,
  player_id bigint NOT NULL REFERENCES public.players(telegram_id) ON DELETE CASCADE,
  proof_path text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  UNIQUE (task_id, player_id)
);
GRANT ALL ON public.task_submissions TO service_role;
ALTER TABLE public.task_submissions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id bigint NOT NULL REFERENCES public.players(telegram_id) ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount >= 100),
  method text NOT NULL CHECK (method IN ('usdt_ton','usdt_trc20','telegram_stars')),
  destination text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
GRANT ALL ON public.withdrawals TO service_role;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.players ADD COLUMN last_vip_spin date;
ALTER TABLE public.players ADD COLUMN pool_multiplier numeric NOT NULL DEFAULT 1;
ALTER TABLE public.players ADD COLUMN permanent_xp_boost boolean NOT NULL DEFAULT false;
ALTER TABLE public.players ADD COLUMN game_level bigint GENERATED ALWAYS AS (floor(log(1.5, (xp::numeric / 2000) + 1))::bigint + 1) STORED;
COMMENT ON COLUMN public.players.level IS 'DEPRECATED: linear level retained for older app versions; use game_level.';

CREATE POLICY "Task proofs are server only" ON storage.objects FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
