-- 1. Upgrade ad_campaigns for multi-platform USDT campaigns with click targets and TXID verification
ALTER TABLE public.ad_campaigns DROP CONSTRAINT IF EXISTS ad_campaigns_package_size_check;
ALTER TABLE public.ad_campaigns DROP CONSTRAINT IF EXISTS ad_campaigns_status_check;

ALTER TABLE public.ad_campaigns ADD COLUMN IF NOT EXISTS platform text NOT NULL DEFAULT 'youtube' CHECK (platform IN ('telegram','youtube','instagram','tiktok'));
ALTER TABLE public.ad_campaigns ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT 'Sponsored Task';
ALTER TABLE public.ad_campaigns ADD COLUMN IF NOT EXISTS target_url text;
ALTER TABLE public.ad_campaigns ADD COLUMN IF NOT EXISTS target_clicks integer NOT NULL DEFAULT 100;
ALTER TABLE public.ad_campaigns ADD COLUMN IF NOT EXISTS current_clicks integer NOT NULL DEFAULT 0 CHECK (current_clicks >= 0);
ALTER TABLE public.ad_campaigns ADD COLUMN IF NOT EXISTS reward_stars numeric(12,2) NOT NULL DEFAULT 0.25 CHECK (reward_stars > 0);
ALTER TABLE public.ad_campaigns ADD COLUMN IF NOT EXISTS txid text;

UPDATE public.ad_campaigns
SET target_url = COALESCE(target_url, youtube_url),
    target_clicks = COALESCE(package_size, 100)
WHERE target_url IS NULL;

ALTER TABLE public.ad_campaigns ALTER COLUMN target_url SET NOT NULL;
ALTER TABLE public.ad_campaigns ALTER COLUMN price_usdt TYPE numeric(12,2) USING round(price_usdt::numeric, 2);

ALTER TABLE public.ad_campaigns ADD CONSTRAINT ad_campaigns_package_size_check CHECK (package_size IN (100, 500, 1000));
ALTER TABLE public.ad_campaigns ADD CONSTRAINT ad_campaigns_target_clicks_check CHECK (target_clicks IN (100, 500, 1000));
ALTER TABLE public.ad_campaigns ADD CONSTRAINT ad_campaigns_status_check CHECK (status IN ('pending','active','approved','rejected','completed'));

CREATE UNIQUE INDEX IF NOT EXISTS ad_campaigns_txid_unique_idx ON public.ad_campaigns (lower(txid)) WHERE txid IS NOT NULL;
CREATE INDEX IF NOT EXISTS ad_campaigns_status_idx ON public.ad_campaigns (status, created_at DESC);

-- 2. Track per-user completion of sponsored campaigns (1 claim per user per campaign)
CREATE TABLE IF NOT EXISTS public.sponsored_task_claims (
  campaign_id uuid NOT NULL REFERENCES public.ad_campaigns(id) ON DELETE CASCADE,
  player_id bigint NOT NULL REFERENCES public.players(telegram_id) ON DELETE CASCADE,
  reward_stars numeric(12,2) NOT NULL CHECK (reward_stars > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, player_id)
);
GRANT ALL ON public.sponsored_task_claims TO service_role;
ALTER TABLE public.sponsored_task_claims ENABLE ROW LEVEL SECURITY;

-- 3. Admin campaign approval transitions 'pending' -> 'active' (or 'rejected')
CREATE OR REPLACE FUNCTION public.review_campaign(_admin bigint, _id uuid, _approve boolean)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE c public.ad_campaigns;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.game_admins WHERE telegram_id = _admin) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  UPDATE public.ad_campaigns
  SET status = CASE WHEN _approve THEN 'active' ELSE 'rejected' END,
      reviewed_at = now()
  WHERE id = _id AND status = 'pending'
  RETURNING * INTO c;
  IF NOT FOUND THEN RETURN false; END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.review_campaign(bigint, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_campaign(bigint, uuid, boolean) TO service_role;

-- 4. Atomic claim for sponsored tasks: 1 per user, +0.25 Stars, auto-completes when current_clicks reaches target_clicks
CREATE OR REPLACE FUNCTION public.claim_sponsored_task(_player bigint, _campaign_id uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  c public.ad_campaigns;
  p public.players;
  claimed public.sponsored_task_claims;
  next_clicks integer;
BEGIN
  SELECT * INTO c FROM public.ad_campaigns WHERE id = _campaign_id FOR UPDATE;
  IF NOT FOUND OR c.status <> 'active' OR c.current_clicks >= c.target_clicks THEN
    RAISE EXCEPTION 'This sponsored task is no longer active';
  END IF;

  SELECT * INTO p FROM public.players WHERE telegram_id = _player FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Player not found';
  END IF;

  INSERT INTO public.sponsored_task_claims(campaign_id, player_id, reward_stars)
  VALUES (_campaign_id, _player, c.reward_stars)
  ON CONFLICT DO NOTHING
  RETURNING * INTO claimed;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'You have already completed this task';
  END IF;

  UPDATE public.players
  SET balance = round((balance + c.reward_stars)::numeric, 2)
  WHERE telegram_id = _player;

  next_clicks := c.current_clicks + 1;
  UPDATE public.ad_campaigns
  SET current_clicks = next_clicks,
      status = CASE WHEN next_clicks >= c.target_clicks THEN 'completed' ELSE 'active' END
  WHERE id = _campaign_id;

  RETURN jsonb_build_object(
    'campaignId', _campaign_id,
    'stars', c.reward_stars,
    'currentClicks', next_clicks,
    'targetClicks', c.target_clicks,
    'completed', next_clicks >= c.target_clicks
  );
END $$;
REVOKE ALL ON FUNCTION public.claim_sponsored_task(bigint, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_sponsored_task(bigint, uuid) TO service_role;
