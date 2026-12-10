ALTER TABLE public.star_purchases DROP CONSTRAINT star_purchases_product_check;
ALTER TABLE public.star_purchases ADD CONSTRAINT star_purchases_product_check CHECK (product IN ('vip','spin','mega'));
