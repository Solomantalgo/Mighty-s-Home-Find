create or replace function public.admin_sales_metrics() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  if not public.is_catalogue_staff() then raise exception 'Staff access required'; end if;
  with paid as (
    select order_id, coalesce(sum(amount_ugx) filter (where status = 'verified'),0) as verified_ugx
    from public.order_payments group by order_id
  ), orders_with_paid as (
    select o.id,o.total_ugx,o.fulfilment_status,coalesce(p.verified_ugx,0) as verified_ugx
    from public.customer_orders o left join paid p on p.order_id = o.id
  )
  select jsonb_build_object(
    'collected_ugx', coalesce((select sum(amount_ugx) from public.order_payments where status = 'verified'),0),
    'paid_sales_ugx', coalesce((select sum(total_ugx) from orders_with_paid where fulfilment_status <> 'cancelled' and verified_ugx >= total_ugx),0),
    'outstanding_ugx', coalesce((select sum(greatest(total_ugx - verified_ugx,0)) from orders_with_paid where fulfilment_status <> 'cancelled'),0),
    'payments_to_review', (select count(*) from public.order_payments where status = 'pending'),
    'orders_awaiting_payment', (select count(*) from public.customer_orders where fulfilment_status = 'awaiting_payment'),
    'customers', (select count(*) from public.customers)
  ) into result;
  return result;
end $$;
revoke all on function public.admin_sales_metrics() from public,anon;
grant execute on function public.admin_sales_metrics() to authenticated;
