-- Manual Mobile Money orders. A submitted transaction ID is never proof of payment.
create table public.customer_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  customer_phone text not null check (char_length(customer_phone) between 9 and 24),
  delivery_location text not null check (char_length(delivery_location) between 3 and 500),
  customer_note text,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 20),
  total_ugx bigint not null check (total_ugx > 0),
  payment_choice text not null check (payment_choice in ('deposit','full')),
  amount_submitted_ugx bigint not null check (amount_submitted_ugx > 0 and amount_submitted_ugx <= total_ugx),
  transaction_id text not null check (char_length(transaction_id) between 4 and 100),
  payment_status text not null default 'pending' check (payment_status in ('pending','verified','rejected')),
  fulfilment_status text not null default 'awaiting_payment' check (fulfilment_status in ('awaiting_payment','confirmed','processing','dispatched','delivered','cancelled')),
  verification_note text,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index customer_orders_transaction_id_unique on public.customer_orders (lower(transaction_id));
create index customer_orders_created_at on public.customer_orders (created_at desc);
create index customer_orders_payment_status on public.customer_orders (payment_status, created_at desc);
create trigger customer_orders_touch_updated_at before update on public.customer_orders for each row execute function public.touch_updated_at();

create table public.order_payment_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.customer_orders(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('submitted','verified','rejected','reset')),
  note text,
  created_at timestamptz not null default now()
);
create index order_payment_events_order_id on public.order_payment_events (order_id, created_at desc);

create or replace function public.record_order_payment_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_payment_events(order_id, action) values (new.id, 'submitted');
  elsif new.payment_status is distinct from old.payment_status then
    insert into public.order_payment_events(order_id, actor_id, action, note)
    values (new.id, (select auth.uid()), case when new.payment_status = 'pending' then 'reset' else new.payment_status end, new.verification_note);
  end if;
  return new;
end $$;
create trigger customer_orders_payment_audit after insert or update on public.customer_orders
  for each row execute function public.record_order_payment_change();

create or replace function public.protect_customer_order() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.id,new.reference,new.customer_name,new.customer_phone,new.delivery_location,new.customer_note,
      new.items,new.total_ugx,new.payment_choice,new.amount_submitted_ugx,new.transaction_id,new.created_at)
     is distinct from
     (old.id,old.reference,old.customer_name,old.customer_phone,old.delivery_location,old.customer_note,
      old.items,old.total_ugx,old.payment_choice,old.amount_submitted_ugx,old.transaction_id,old.created_at) then
    raise exception 'Order details and submitted payment reference are immutable';
  end if;
  if new.payment_status is distinct from old.payment_status then
    if (select auth.uid()) is null or new.verified_by is distinct from (select auth.uid())
       or nullif(btrim(new.verification_note),'') is null then
      raise exception 'Payment changes require a staff member and verification note';
    end if;
    new.verified_at := now();
  end if;
  return new;
end $$;
create trigger customer_orders_protect before update on public.customer_orders
  for each row execute function public.protect_customer_order();

alter table public.customer_orders enable row level security;
alter table public.order_payment_events enable row level security;
create policy "staff read orders" on public.customer_orders for select to authenticated using (public.is_catalogue_staff());
create policy "staff reconcile orders" on public.customer_orders for update to authenticated
  using (public.is_catalogue_staff()) with check (public.is_catalogue_staff());
create policy "staff read payment events" on public.order_payment_events for select to authenticated using (public.is_catalogue_staff());
grant select, update on public.customer_orders to authenticated;
grant select on public.order_payment_events to authenticated;
revoke all on public.customer_orders, public.order_payment_events from anon;

-- The server calls this with its private key after validating the live catalogue.
-- This function makes order insertion and the initial audit event atomic.
create or replace function public.create_customer_order(
  p_reference text, p_name text, p_phone text, p_location text, p_note text,
  p_items jsonb, p_total bigint, p_choice text, p_amount bigint, p_transaction text
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if p_choice = 'full' and p_amount <> p_total then raise exception 'Full payment amount must equal total'; end if;
  if p_choice = 'deposit' and p_amount <> least(100000::bigint, p_total) then raise exception 'Incorrect deposit amount'; end if;
  insert into public.customer_orders(reference,customer_name,customer_phone,delivery_location,customer_note,items,total_ugx,payment_choice,amount_submitted_ugx,transaction_id)
  values (p_reference,p_name,p_phone,p_location,p_note,p_items,p_total,p_choice,p_amount,p_transaction)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.create_customer_order(text,text,text,text,text,jsonb,bigint,text,bigint,text) from public, anon, authenticated;
grant execute on function public.create_customer_order(text,text,text,text,text,jsonb,bigint,text,bigint,text) to service_role;
