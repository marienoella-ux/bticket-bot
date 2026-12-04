create or replace function credit_recharge(p_deposit_id uuid)
returns integer
language plpgsql
as $$
declare
  v_phone varchar;
  v_credits integer;
  v_new integer;
begin
  update recharge_payments
     set status = 'completed', credited_at = now()
   where deposit_id = p_deposit_id
     and status in ('pending', 'expired')
  returning phone_number, pack_credits into v_phone, v_credits;

  if not found then
    return null;  -- déjà crédité, ou inconnu
  end if;

  update users
     set receipt_quota = coalesce(receipt_quota, 0) + v_credits
   where phone_number = v_phone
  returning receipt_quota into v_new;

  if v_new is null then
    raise exception 'vendeur introuvable pour %', v_phone;  -- annule tout
  end if;

  return v_new;
end;
$$;
