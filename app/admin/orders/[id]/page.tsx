import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminHeaderBrand, AdminNav } from "@/app/admin/products/page";
import { requireAdmin } from "@/lib/supabase/server";
import { formatUGX } from "@/lib/sample-data";
import { nextOrderStatuses, orderStatusLabels, paymentSummary, type OrderPayment } from "@/lib/order-summary";
import { changeOrderStatus, reconcilePayment, recordPayment } from "../actions";

export const dynamic = "force-dynamic";
type Item = { product_name: string; design: string; colour: string; size: string; quantity: number; unit_price_ugx: number; line_total_ugx: number };
type History = { id: number; from_status: string | null; to_status: string; actor_id: string | null; reason: string | null; created_at: string };
type PaymentEvent = { id: number; status: string; note: string | null; actor_id: string | null; created_at: string };

export default async function OrderDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) redirect("/admin/login");
  const [{ id }, feedback] = await Promise.all([params, searchParams]);
  const { data: order, error } = await supabase.from("customer_orders")
    .select("id,reference,customer_id,customer_name,customer_phone,delivery_location,customer_note,items,total_ugx,fulfilment_status,created_at")
    .eq("id", id).maybeSingle();
  if (error || !order) notFound();
  const [{ data: paymentRows }, { data: statusRows }, { data: eventRows }] = await Promise.all([
    supabase.from("order_payments").select("id,kind,amount_ugx,transaction_id,status,source,verification_note,created_at,verified_at").eq("order_id", id).order("created_at"),
    supabase.from("order_status_history").select("id,from_status,to_status,actor_id,reason,created_at").eq("order_id", id).order("created_at", { ascending: false }),
    supabase.from("payment_ledger_events").select("id,status,note,actor_id,created_at").eq("order_id", id).order("created_at", { ascending: false }),
  ]);
  const payments = (paymentRows ?? []) as OrderPayment[];
  const statusHistory = (statusRows ?? []) as History[];
  const events = (eventRows ?? []) as PaymentEvent[];
  const payment = paymentSummary(order.total_ugx, payments);
  const available = Math.max(0, payment.due - payment.pending);
  const next = (nextOrderStatuses[order.fulfilment_status] || []).filter(status => status !== "cancelled" && !(status === "confirmed" && payment.verified === 0) && !(status === "delivered" && payment.due > 0));
  const actorIds = [...new Set([...statusHistory.map(row => row.actor_id), ...events.map(row => row.actor_id)].filter((value): value is string => !!value))];
  const { data: staff } = actorIds.length ? await supabase.from("staff_profiles").select("user_id,display_name,email").in("user_id", actorIds) : { data: [] };
  const actorName = (actorId: string | null) => !actorId ? "System" : staff?.find(row => row.user_id === actorId)?.display_name || staff?.find(row => row.user_id === actorId)?.email || "Staff member";
  return <div className="admin-shell"><AdminNav active="Orders"/><main className="admin-main">
    <header className="admin-topbar"><div><Link className="admin-back-link" href="/admin/orders">‹ Orders</Link><h1>{order.reference}</h1></div><AdminHeaderBrand/></header>
    <section className="admin-content admin-order-detail">
      {feedback.error && <p className="admin-alert" role="alert">{feedback.error}</p>}
      {feedback.notice && <p className="admin-form-success" role="status">{feedback.notice}</p>}
      <div className="admin-order-hero"><div><span>Payment</span><strong>{payment.label}</strong><small>{formatUGX(payment.verified)} verified · {formatUGX(payment.due)} due</small></div><div><span>Order status</span><strong>{orderStatusLabels[order.fulfilment_status]}</strong><small>Placed {new Date(order.created_at).toLocaleString("en-UG")}</small></div><div><span>Bed total</span><strong>{formatUGX(order.total_ugx)}</strong><small>Delivery fee confirmed separately</small></div></div>
      <div className="admin-order-detail-grid">
        <section className="admin-panel"><h2>Bed choices</h2><ul className="admin-detail-items">{(order.items as Item[]).map((item, index) => <li key={index}><span><b>{item.product_name}</b><small>{item.design} · {item.colour} · {item.size} · Qty {item.quantity}</small></span><strong>{formatUGX(item.line_total_ugx)}</strong></li>)}</ul><div className="admin-order-customer"><h3>Customer</h3><p><b>{order.customer_name}</b><br/><a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a><br/>{order.delivery_location}</p>{order.customer_note && <p>Note: {order.customer_note}</p>}{order.customer_id && <Link href={`/admin/customers/${order.customer_id}`}>Open customer profile →</Link>}</div></section>
        <section className="admin-panel"><h2>Order progress</h2><p>Each step is recorded. Delivery requires the full bed balance to be verified.</p><div className="admin-order-stage-actions">{next.map(status => <form action={changeOrderStatus} key={status}><input type="hidden" name="orderId" value={id}/><input type="hidden" name="status" value={status}/><button className="admin-primary">Mark {orderStatusLabels[status]}</button></form>)}</div>{(nextOrderStatuses[order.fulfilment_status] || []).includes("cancelled") && <details className="admin-cancel-order"><summary>Cancel order</summary><form action={changeOrderStatus}><input type="hidden" name="orderId" value={id}/><input type="hidden" name="status" value="cancelled"/><label>Reason<input name="reason" required minLength={5} maxLength={500}/></label><button className="admin-secondary">Confirm cancellation</button></form></details>}{payment.verified === 0 && order.fulfilment_status === "awaiting_payment" && <p>Verify a transfer before confirming this order.</p>}{payment.due > 0 && order.fulfilment_status === "dispatched" && <p>Verify the remaining {formatUGX(payment.due)} before marking delivered.</p>}<h3>Status history</h3><ol className="admin-history-list">{statusHistory.map(entry => <li key={entry.id}><b>{orderStatusLabels[entry.to_status] || entry.to_status}</b><small>{new Date(entry.created_at).toLocaleString("en-UG")} · {actorName(entry.actor_id)}</small>{entry.reason && <span>{entry.reason}</span>}</li>)}</ol></section>
      </div>
      <section className="admin-panel"><div className="admin-panel-head"><div><h2>Payment ledger</h2><p>Check the provider transaction, amount and recipient before verifying. Pending transfers are excluded from money collected.</p></div></div><div className="admin-payment-list">{payments.map(entry => <article key={entry.id} className="admin-payment-entry"><div className="admin-payment-entry-head"><div><b>{entry.kind === "additional" ? "Further payment" : entry.kind === "deposit" ? "Deposit" : "Full payment"}</b><small>{new Date(entry.created_at).toLocaleString("en-UG")}</small></div><strong>{formatUGX(entry.amount_ugx)}</strong><em className={`status-pill status-${entry.status}`}>{entry.status}</em></div><p>Transaction ID: <b>{entry.transaction_id}</b></p>{entry.verification_note && <p>Decision note: {entry.verification_note}</p>}{entry.status === "pending" && <form action={reconcilePayment} className="admin-order-review"><input type="hidden" name="orderId" value={id}/><input type="hidden" name="paymentId" value={entry.id}/><label>Verification note<input name="note" required minLength={5} maxLength={500} placeholder="Provider record, amount and recipient checked"/></label><button className="admin-primary" name="status" value="verified">Verify transfer</button><button className="admin-secondary" name="status" value="rejected">Reject</button></form>}</article>)}</div>{available > 0 && order.fulfilment_status !== "cancelled" && <details className="admin-add-payment"><summary>Record another transfer</summary><form action={recordPayment} className="admin-order-review"><input type="hidden" name="orderId" value={id}/><label>Amount received (UGX)<input type="number" name="amount" required min={1} max={available} defaultValue={available}/></label><label>Transaction ID<input name="transactionId" required minLength={4} maxLength={100}/></label><button className="admin-primary">Record as pending</button></form><p>Available amount: {formatUGX(available)}. A second staff check is still required before this money counts as collected.</p></details>}</section>
      <section className="admin-panel"><h2>Payment activity</h2><ol className="admin-history-list">{events.map(entry => <li key={entry.id}><b>{entry.status === "pending" ? "Transfer submitted" : entry.status === "verified" ? "Transfer verified" : "Transfer rejected"}</b><small>{new Date(entry.created_at).toLocaleString("en-UG")} · {actorName(entry.actor_id)}</small>{entry.note && <span>{entry.note}</span>}</li>)}</ol></section>
    </section>
  </main></div>;
}
