create table public.players (
  telegram_id bigint primary key,
  username text,
  first_name text not null default 'Player',
  balance integer not null default 0,
  in_pool boolean not null default false,
  joined_pool_at timestamptz,
  created_at timestamptz not null default now()
);
grant all on public.players to service_role;
alter table public.players enable row level security;

create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  sender_id bigint not null,
  recipient_id bigint not null,
  gift_type text not null,
  amount integer not null,
  fee integer not null,
  net integer not null,
  status text not null default 'pending',
  charge_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index gifts_sender_idx on public.gifts (sender_id, created_at desc);
create index gifts_recipient_idx on public.gifts (recipient_id, created_at desc);
grant all on public.gifts to service_role;
alter table public.gifts enable row level security;

create table public.admin_wallet (
  id int primary key default 1 check (id = 1),
  balance integer not null default 0
);
insert into public.admin_wallet (id, balance) values (1, 0);
grant all on public.admin_wallet to service_role;
alter table public.admin_wallet enable row level security;

create or replace function public.settle_gift(_gift_id uuid, _charge_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare g public.gifts;
begin
  update public.gifts set status = 'paid', charge_id = _charge_id, paid_at = now()
   where id = _gift_id and status = 'pending' returning * into g;
  if not found then return false; end if;
  update public.players set balance = balance + g.net where telegram_id = g.recipient_id;
  update public.admin_wallet set balance = balance + g.fee where id = 1;
  return true;
end $$;
revoke execute on function public.settle_gift(uuid, text) from public, anon, authenticated;
grant execute on function public.settle_gift(uuid, text) to service_role;