import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminHeaderBrand, AdminNav } from "@/app/admin/products/page";
import { requireAdmin } from "@/lib/supabase/server";
import { formatUGX } from "@/lib/sample-data";
import { paymentSummary, orderStatusLabels, type OrderPayment } from "@/lib/order-summary";

export const dynamic = "force-dynamic";
type OrderRow = {
  id: string; reference: string; customer_name: string; customer_phone: string;
  total_ugx: number; fulfilment_status: string; created_at: string;
  order_payments: OrderPayment[];
};
type Metrics = { collected_ugx: number; paid_sales_ugx: number; outstanding_ugx: number; payments_to_review: number };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) redirect("/admin/login");
  const { q = "" } = await searchParams;
  const [{ data, error }, { data: metricsData, error: metricsError }] = await Promise.all([
    supabase.from("customer_orders")
      .select("id,reference,customer_name,customer_phone,total_ugx,fulfilment_status,created_at,order_payments(id,kind,amount_ugx,transaction_id,status,source,verification_note,created_at,verified_at)")
      .order("created_at", { ascending: false }).limit(100),
    supabase.rpc("admin_sales_metrics"),
  ]);
  const rows = (data ?? []) as OrderRow[];
  const query = q.trim().toLowerCase();
  const filtered = query ? rows.filter(order => [order.reference, order.customer_name, order.customer_phone].some(value => value.toLowerCase().includes(query))) : rows;
  const metrics = metricsData as Metrics | null;
  return <div className="admin-shell"><AdminNav active="Orders"/><main className="admin-main">
    <header className="admin-topbar"><div><span className="admin-kicker">OPERATIONS</span><h1>Orders & payments</h1></div><AdminHeaderBrand/></header>
    <section className="admin-content">
      {(error || metricsError) && <p className="admin-alert">Order data is unavailable. {error?.message || metricsError?.message}</p>}
      <div className="admin-money-grid">
        <article><span>Verified money collected</span><strong>{metrics ? formatUGX(metrics.collected_ugx) : "—"}</strong><small>Gross Mobile Money received, before refunds</small></article>
        <article><span>Fully paid bed sales</span><strong>{metrics ? formatUGX(metrics.paid_sales_ugx) : "—"}</strong><small>Excludes cancelled orders</small></article>
        <article><span>Outstanding bed balances</span><strong>{metrics ? formatUGX(metrics.outstanding_ugx) : "—"}</strong><small>Excludes cancelled orders and delivery fees</small></article>
        <article><span>Transfers to review</span><strong>{metrics?.payments_to_review ?? "—"}</strong><small>Submitted IDs are not verified money</small></article>
      </div>
      <div className="admin-panel admin-orders-panel"><div className="admin-panel-head"><div><h2>Latest orders</h2><p>Open an order to review each transfer and update fulfilment.</p></div></div>
        <form className="admin-filters"><label className="admin-search"><input name="q" defaultValue={q} placeholder="Find reference, name or phone"/></label><button className="admin-secondary">Search</button></form>
        {!error && !filtered.length && <div className="admin-empty">No orders match your search.</div>}
        <div className="admin-order-list">{filtered.map(order => {
          const payment = paymentSummary(order.total_ugx, order.order_payments || []);
          return <Link className="admin-order-list-card" key={order.id} href={`/admin/orders/${order.id}`}>
            <div><b>{order.reference}</b><small>{order.customer_name} · {order.customer_phone}</small></div>
            <div><span>Payment</span><b>{payment.label}</b><small>{formatUGX(payment.verified)} verified · {formatUGX(payment.due)} due</small></div>
            <div><span>Order</span><b>{orderStatusLabels[order.fulfilment_status] || order.fulfilment_status}</b><small>{new Date(order.created_at).toLocaleDateString("en-UG")}</small></div>
            <strong>{formatUGX(order.total_ugx)} →</strong>
          </Link>;
        })}</div>
        {rows.length === 100 && <p className="admin-list-note">Showing the latest 100 orders. Financial totals include all orders.</p>}
      </div>
    </section>
  </main></div>;
}
