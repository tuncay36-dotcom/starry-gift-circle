ALTER TABLE public.players
  ADD COLUMN level bigint GENERATED ALWAYS AS ((xp / 1000) + 1) STORED,
  ADD COLUMN stars_balance integer GENERATED ALWAYS AS (balance) STORED,
  ADD COLUMN spin_tickets integer GENERATED ALWAYS AS (paid_spins) STORED;
COMMENT ON COLUMN public.players.level IS 'Derived from persisted XP; one level per 1000 XP, starting at 1.';
COMMENT ON COLUMN public.players.stars_balance IS 'In-app Stars balance synchronized with the existing transactional balance.';
COMMENT ON COLUMN public.players.spin_tickets IS 'Purchased spin tickets synchronized with paid_spins; daily free spin is tracked separately.';
GRANT ALL ON public.players, public.gifts, public.star_purchases, public.usdt_requests TO service_role;