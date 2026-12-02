create or replace function public.protect_customer_order() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.id,new.reference,new.customer_name,new.customer_phone,new.delivery_location,new.customer_note,
      new.items,new.total_ugx,new.payment_choice,new.amount_submitted_ugx,new.transaction_id,
      new.fulfilment_status,new.created_at)
     is distinct from
     (old.id,old.reference,old.customer_name,old.customer_phone,old.delivery_location,old.customer_note,
      old.items,old.total_ugx,old.payment_choice,old.amount_submitted_ugx,old.transaction_id,
      old.fulfilment_status,old.created_at) then
    raise exception 'Order details and fulfilment state are immutable in payment reconciliation';
  end if;
  if new.payment_status is distinct from old.payment_status then
    if old.payment_status <> 'pending' or new.payment_status not in ('verified','rejected') then
      raise exception 'Only pending payment submissions can be reconciled';
    end if;
    if (select auth.uid()) is null or new.verified_by is distinct from (select auth.uid())
       or nullif(btrim(new.verification_note),'') is null then
      raise exception 'Payment changes require a staff member and verification note';
    end if;
    new.verified_at := now();
  elsif (new.verified_by,new.verified_at,new.verification_note)
     is distinct from (old.verified_by,old.verified_at,old.verification_note) then
    raise exception 'Verification evidence cannot change without a payment decision';
  end if;
  return new;
end $$;
