import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminHeaderBrand, AdminNav } from "@/app/admin/products/page";
import { requireAdmin } from "@/lib/supabase/server";
import { formatUGX } from "@/lib/sample-data";
import { orderStatusLabels } from "@/lib/order-summary";
import { deleteCustomer, updateCustomer } from "../actions";

export const dynamic = "force-dynamic";
export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; notice?: string }> }) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) redirect("/admin/login");
  const [{ id }, feedback] = await Promise.all([params, searchParams]);
  const [{ data: customer, error }, { data: orders }] = await Promise.all([
    supabase.from("customers").select("id,name,phone,email,delivery_location,notes,created_at").eq("id", id).maybeSingle(),
    supabase.from("customer_orders").select("id,reference,total_ugx,fulfilment_status,created_at").eq("customer_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (error || !customer) notFound();
  return <div className="admin-shell"><AdminNav active="Customers"/><main className="admin-main"><header className="admin-topbar"><div><Link className="admin-back-link" href="/admin/customers">‹ Customers</Link><h1>{customer.name}</h1></div><AdminHeaderBrand/></header><section className="admin-content admin-order-detail">
    {feedback.error && <p className="admin-alert" role="alert">{feedback.error}</p>}{feedback.notice && <p className="admin-form-success" role="status">{feedback.notice}</p>}
    <section className="admin-panel"><h2>Profile details</h2><p>Created {new Date(customer.created_at).toLocaleDateString("en-UG")}. Changes here do not rewrite historic orders.</p><form action={updateCustomer} className="admin-customer-form"><input type="hidden" name="id" value={id}/><label>Name<input name="name" required minLength={2} maxLength={120} defaultValue={customer.name}/></label><label>Phone<input name="phone" type="tel" required defaultValue={customer.phone}/></label><label>Email<input name="email" type="email" defaultValue={customer.email || ""}/></label><label>Delivery location<input name="location" defaultValue={customer.delivery_location || ""}/></label><label className="wide">Internal note<textarea name="notes" defaultValue={customer.notes || ""}/></label><button className="admin-primary">Save changes</button></form></section>
    <section className="admin-panel"><h2>Order history</h2>{!orders?.length ? <p>No linked orders yet.</p> : <div className="admin-customer-orders">{orders.map(order => <Link href={`/admin/orders/${order.id}`} key={order.id}><span><b>{order.reference}</b><small>{new Date(order.created_at).toLocaleDateString("en-UG")} · {orderStatusLabels[order.fulfilment_status]}</small></span><strong>{formatUGX(order.total_ugx)}</strong></Link>)}</div>}</section>
    {user.role === "owner" && <details className="admin-panel admin-delete-customer"><summary>Delete customer profile</summary><p>This removes the profile and unlinks it from orders. Historic order snapshots remain for accounting and support.</p><form action={deleteCustomer}><input type="hidden" name="id" value={id}/><label><input type="checkbox" name="confirm" value="delete" required/> I understand historic orders remain</label><button className="admin-secondary">Delete profile</button></form></details>}
  </section></main></div>;
}
