create table recharge_payments (
  id bigint generated always as identity primary key,
  deposit_id uuid not null unique,
  phone_number varchar not null,
  payer_phone varchar not null,
  pack_credits integer not null,
  amount integer not null,
  currency varchar not null default 'XAF',
  provider varchar not null,
  status varchar not null default 'pending',
  created_at timestamptz not null default now(),
  credited_at timestamptz
);

create index recharge_payments_status_idx on recharge_payments (status, created_at);
