-- Customer profiles, independent transfer entries, and a guarded order pipeline.
create or replace function public.normalize_customer_phone(value text) returns text
language sql immutable set search_path = '' as $$
  select case
    when length(regexp_replace(coalesce(value, ''), '[^0-9]', '', 'g')) = 10
      and left(regexp_replace(value, '[^0-9]', '', 'g'), 1) = '0'
      then '256' || substr(regexp_replace(value, '[^0-9]', '', 'g'), 2)
    when length(regexp_replace(coalesce(value, ''), '[^0-9]', '', 'g')) = 9
      then '256' || regexp_replace(value, '[^0-9]', '', 'g')
    when length(regexp_replace(coalesce(value, ''), '[^0-9]', '', 'g')) between 11 and 15
      then regexp_replace(value, '[^0-9]', '', 'g')
    else null
  end
$$;

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  phone text not null,
  phone_normalized text not null unique,
  email text,
  delivery_location text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger customers_touch_updated_at before update on public.customers
  for each row execute function public.touch_updated_at();
create or replace function public.guard_customer_phone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.normalize_customer_phone(new.phone) is null then raise exception 'Invalid customer phone'; end if;
  new.phone_normalized := public.normalize_customer_phone(new.phone);
  return new;
end $$;
create trigger customers_guard_phone before insert or update on public.customers
  for each row execute function public.guard_customer_phone();

alter table public.customer_orders add column customer_id uuid references public.customers(id) on delete set null;
alter table public.customer_orders add column status_changed_by uuid references auth.users(id) on delete set null;
alter table public.customer_orders add column status_changed_at timestamptz;
alter table public.customer_orders add column status_reason text;
alter table public.customer_orders drop constraint if exists customer_orders_fulfilment_status_check;
alter table public.customer_orders add constraint customer_orders_fulfilment_status_check
  check (fulfilment_status in ('awaiting_payment','confirmed','processing','ready_for_dispatch','dispatched','delivered','cancelled'));
create index customer_orders_customer_id on public.customer_orders(customer_id, created_at desc);

create or replace function public.attach_order_customer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare canonical text;
begin
  canonical := public.normalize_customer_phone(new.customer_phone);
  if canonical is null then raise exception 'Invalid customer phone number'; end if;
  insert into public.customers(name,phone,phone_normalized,delivery_location)
    values(new.customer_name,new.customer_phone,canonical,new.delivery_location)
    on conflict(phone_normalized) do update set updated_at = now()
    returning id into new.customer_id;
  return new;
end $$;
create trigger customer_orders_attach_customer before insert on public.customer_orders
  for each row execute function public.attach_order_customer();

insert into public.customers(name,phone,phone_normalized,delivery_location)
select distinct on (public.normalize_customer_phone(customer_phone))
  customer_name, customer_phone, public.normalize_customer_phone(customer_phone), delivery_location
from public.customer_orders
where public.normalize_customer_phone(customer_phone) is not null
order by public.normalize_customer_phone(customer_phone), created_at desc
on conflict(phone_normalized) do nothing;
update public.customer_orders o set customer_id = c.id from public.customers c
where o.customer_id is null and c.phone_normalized = public.normalize_customer_phone(o.customer_phone);

create table public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.customer_orders(id) on delete cascade,
  kind text not null check (kind in ('deposit','full','additional')),
  amount_ugx bigint not null check (amount_ugx > 0),
  transaction_id text not null check (char_length(btrim(transaction_id)) between 4 and 100),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  source text not null check (source in ('checkout','staff')),
  recorded_by uuid references auth.users(id) on delete set null,
  verification_note text,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index order_payments_transaction_id_unique on public.order_payments(lower(transaction_id));
create unique index order_payments_one_initial on public.order_payments(order_id) where kind in ('deposit','full');
create index order_payments_order_created on public.order_payments(order_id, created_at);
create index order_payments_status_created on public.order_payments(status, created_at desc);

create or replace function public.add_initial_order_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.order_payments(order_id,kind,amount_ugx,transaction_id,source)
  values(new.id,new.payment_choice,new.amount_submitted_ugx,new.transaction_id,'checkout');
  return new;
end $$;
create trigger customer_orders_initial_payment after insert on public.customer_orders
  for each row execute function public.add_initial_order_payment();

insert into public.order_payments(order_id,kind,amount_ugx,transaction_id,status,source,verification_note,verified_by,verified_at)
select id,payment_choice,amount_submitted_ugx,transaction_id,payment_status,'checkout',verification_note,verified_by,verified_at
from public.customer_orders
on conflict do nothing;

create or replace function public.guard_order_payment() returns trigger
language plpgsql set search_path = '' as $$
declare order_total bigint; committed bigint;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pending' or new.verified_by is not null or new.verified_at is not null then
      raise exception 'New transfers must await verification';
    end if;
    if new.kind = 'additional' then
      if not public.is_catalogue_staff() or new.source <> 'staff' or new.recorded_by is distinct from (select auth.uid()) then
        raise exception 'Staff access is required to record an additional transfer';
      end if;
      select total_ugx into order_total from public.customer_orders where id = new.order_id and fulfilment_status <> 'cancelled' for update;
      if order_total is null then raise exception 'Order is unavailable'; end if;
      select coalesce(sum(amount_ugx),0) into committed from public.order_payments
        where order_id = new.order_id and status in ('pending','verified');
      if committed + new.amount_ugx > order_total then raise exception 'Transfer exceeds the unpaid bed balance'; end if;
    end if;
  else
    if (new.id,new.order_id,new.kind,new.amount_ugx,new.transaction_id,new.source,new.recorded_by,new.created_at)
       is distinct from (old.id,old.order_id,old.kind,old.amount_ugx,old.transaction_id,old.source,old.recorded_by,old.created_at) then
      raise exception 'Transfer details are immutable';
    end if;
    if old.status <> 'pending' or new.status not in ('verified','rejected') or new.status = old.status then
      raise exception 'Only pending transfers can be reconciled';
    end if;
    if not public.is_catalogue_staff() or new.verified_by is distinct from (select auth.uid())
       or char_length(btrim(coalesce(new.verification_note,''))) < 5 then
      raise exception 'Verification requires staff identity and a note';
    end if;
    new.verified_at := now();
  end if;
  return new;
end $$;
create trigger order_payments_guard before insert or update on public.order_payments
  for each row execute function public.guard_order_payment();

create table public.payment_ledger_events (
  id bigint generated always as identity primary key,
  payment_id uuid not null references public.order_payments(id) on delete cascade,
  order_id uuid not null references public.customer_orders(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  status text not null,
  note text,
  created_at timestamptz not null default now()
);
create index payment_ledger_events_order on public.payment_ledger_events(order_id, created_at);
create or replace function public.audit_order_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.payment_ledger_events(payment_id,order_id,actor_id,status,note)
    values(new.id,new.order_id,coalesce(new.verified_by,new.recorded_by),new.status,new.verification_note);
  if tg_op = 'UPDATE' and new.kind in ('deposit','full') then
    update public.customer_orders set payment_status = new.status,
      verification_note = new.verification_note, verified_by = new.verified_by
    where id = new.order_id;
  end if;
  return new;
end $$;
create trigger order_payments_audit after insert or update on public.order_payments
  for each row execute function public.audit_order_payment();
insert into public.payment_ledger_events(payment_id,order_id,actor_id,status,note,created_at)
select id,order_id,coalesce(verified_by,recorded_by),status,verification_note,created_at from public.order_payments;

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.customer_orders(id) on delete cascade,
  from_status text,
  to_status text not null,
  actor_id uuid references auth.users(id) on delete set null,
  reason text,
  created_at timestamptz not null default now()
);
create index order_status_history_order on public.order_status_history(order_id, created_at);
insert into public.order_status_history(order_id,to_status,actor_id,reason,created_at)
select id,fulfilment_status,status_changed_by,status_reason,created_at from public.customer_orders;

create or replace function public.protect_customer_order() returns trigger
language plpgsql set search_path = '' as $$
declare verified_total bigint;
begin
  if (new.id,new.reference,new.customer_name,new.customer_phone,new.delivery_location,new.customer_note,
      new.items,new.total_ugx,new.payment_choice,new.amount_submitted_ugx,new.transaction_id,new.created_at)
     is distinct from
     (old.id,old.reference,old.customer_name,old.customer_phone,old.delivery_location,old.customer_note,
      old.items,old.total_ugx,old.payment_choice,old.amount_submitted_ugx,old.transaction_id,old.created_at) then
    raise exception 'Historic order details are immutable';
  end if;
  if new.payment_status is distinct from old.payment_status then
    if old.payment_status <> 'pending' or new.payment_status not in ('verified','rejected')
      or new.verified_by is distinct from (select auth.uid())
      or char_length(btrim(coalesce(new.verification_note,''))) < 5 then
      raise exception 'Initial payment requires a recorded staff decision';
    end if;
    new.verified_at := now();
  elsif (new.verified_by,new.verified_at,new.verification_note)
    is distinct from (old.verified_by,old.verified_at,old.verification_note) then
    raise exception 'Initial payment evidence cannot be changed separately';
  end if;
  if new.fulfilment_status is distinct from old.fulfilment_status then
    if not public.is_catalogue_staff() or new.status_changed_by is distinct from (select auth.uid()) then
      raise exception 'Staff identity required for order status changes';
    end if;
    if not (
      (old.fulfilment_status = 'awaiting_payment' and new.fulfilment_status in ('confirmed','cancelled')) or
      (old.fulfilment_status = 'confirmed' and new.fulfilment_status in ('processing','cancelled')) or
      (old.fulfilment_status = 'processing' and new.fulfilment_status in ('ready_for_dispatch','cancelled')) or
      (old.fulfilment_status = 'ready_for_dispatch' and new.fulfilment_status in ('dispatched','cancelled')) or
      (old.fulfilment_status = 'dispatched' and new.fulfilment_status = 'delivered')
    ) then raise exception 'Invalid order status transition'; end if;
    if new.fulfilment_status = 'cancelled' and char_length(btrim(coalesce(new.status_reason,''))) < 5 then
      raise exception 'Cancellation requires a reason';
    end if;
    select coalesce(sum(amount_ugx),0) into verified_total from public.order_payments
      where order_id = new.id and status = 'verified';
    if new.fulfilment_status = 'confirmed' and verified_total = 0 then
      raise exception 'Verify a transfer before confirming the order';
    end if;
    if new.fulfilment_status = 'delivered' and verified_total < new.total_ugx then
      raise exception 'The full bed balance must be verified before delivery';
    end if;
    new.status_changed_at := now();
  elsif (new.status_changed_by,new.status_changed_at,new.status_reason)
    is distinct from (old.status_changed_by,old.status_changed_at,old.status_reason) then
    raise exception 'Order status evidence cannot change separately';
  end if;
  return new;
end $$;

create or replace function public.audit_order_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history(order_id,to_status) values(new.id,new.fulfilment_status);
  elsif new.fulfilment_status is distinct from old.fulfilment_status then
    insert into public.order_status_history(order_id,from_status,to_status,actor_id,reason)
      values(new.id,old.fulfilment_status,new.fulfilment_status,new.status_changed_by,new.status_reason);
  end if;
  return new;
end $$;
create trigger customer_orders_status_audit after insert or update on public.customer_orders
  for each row execute function public.audit_order_status();

alter table public.customers enable row level security;
alter table public.order_payments enable row level security;
alter table public.payment_ledger_events enable row level security;
alter table public.order_status_history enable row level security;
create policy "staff read customers" on public.customers for select to authenticated using (public.is_catalogue_staff());
create policy "staff create customers" on public.customers for insert to authenticated with check (public.is_catalogue_staff());
create policy "staff edit customers" on public.customers for update to authenticated using (public.is_catalogue_staff()) with check (public.is_catalogue_staff());
create policy "owners delete customers" on public.customers for delete to authenticated using (public.is_catalogue_owner());
create policy "staff read transfers" on public.order_payments for select to authenticated using (public.is_catalogue_staff());
create policy "staff add further transfers" on public.order_payments for insert to authenticated
  with check (public.is_catalogue_staff() and kind = 'additional' and source = 'staff' and recorded_by = (select auth.uid()));
create policy "staff verify transfers" on public.order_payments for update to authenticated
  using (public.is_catalogue_staff()) with check (public.is_catalogue_staff());
create policy "staff read transfer history" on public.payment_ledger_events for select to authenticated using (public.is_catalogue_staff());
create policy "staff read order history" on public.order_status_history for select to authenticated using (public.is_catalogue_staff());
grant select,insert,update,delete on public.customers to authenticated;
grant select,insert,update on public.order_payments to authenticated;
grant select on public.payment_ledger_events,public.order_status_history to authenticated;
grant select,insert,update,delete on public.customers to service_role;
grant select,insert,update on public.order_payments to service_role;
grant select,insert on public.payment_ledger_events,public.order_status_history to service_role;
grant usage,select on sequence public.payment_ledger_events_id_seq to service_role;
grant usage,select on sequence public.order_status_history_id_seq to service_role;
revoke all on public.customers,public.order_payments,public.payment_ledger_events,public.order_status_history from anon;
