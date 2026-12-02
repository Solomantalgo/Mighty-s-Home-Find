grant select, insert, update on public.customer_orders to service_role;
grant select, insert on public.order_payment_events to service_role;
grant usage, select on sequence public.order_payment_events_id_seq to service_role;
