import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminHeaderBrand, AdminNav } from "@/app/admin/products/page";
import { requireAdmin } from "@/lib/supabase/server";
import { createCustomer } from "./actions";

export const dynamic = "force-dynamic";
type Customer = { id: string; name: string; phone: string; email: string | null; delivery_location: string | null; created_at: string };
export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; error?: string; notice?: string }> }) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) redirect("/admin/login");
  const params = await searchParams;
  const { data, error } = await supabase.from("customers").select("id,name,phone,email,delivery_location,created_at").order("created_at", { ascending: false }).limit(100);
  const rows = (data || []) as Customer[];
  const q = (params.q || "").trim().toLowerCase();
  const matches = q ? rows.filter(customer => [customer.name, customer.phone, customer.email || ""].some(value => value.toLowerCase().includes(q))) : rows;
  return <div className="admin-shell"><AdminNav active="Customers"/><main className="admin-main"><header className="admin-topbar"><div><span className="admin-kicker">RELATIONSHIPS</span><h1>Customers</h1></div><AdminHeaderBrand/></header><section className="admin-content">
    {params.error && <p className="admin-alert" role="alert">{params.error}</p>}{params.notice && <p className="admin-form-success" role="status">{params.notice}</p>}
    {error && <p className="admin-alert">Customers could not be loaded: {error.message}</p>}
    <div className="admin-panel"><div className="admin-panel-head"><div><h2>Customer profiles</h2><p>Checkout creates a profile from the customer’s details. You can also add one here.</p></div></div><details className="admin-add-payment"><summary>Add customer</summary><form action={createCustomer} className="admin-customer-form"><label>Name<input name="name" required minLength={2} maxLength={120}/></label><label>Phone<input name="phone" type="tel" required/></label><label>Email (optional)<input name="email" type="email"/></label><label>Delivery location (optional)<input name="location"/></label><label className="wide">Internal note (optional)<textarea name="notes"/></label><button className="admin-primary">Create profile</button></form></details></div>
    <div className="admin-panel admin-orders-panel"><form className="admin-filters"><label className="admin-search"><input name="q" defaultValue={params.q} placeholder="Find name, phone or email"/></label><button className="admin-secondary">Search</button></form>{!error && !matches.length && <div className="admin-empty">No customer profiles match your search.</div>}<div className="admin-customer-list">{matches.map(customer => <Link key={customer.id} href={`/admin/customers/${customer.id}`}><span className="admin-customer-avatar">{customer.name.charAt(0).toUpperCase()}</span><span><b>{customer.name}</b><small>{customer.phone}{customer.email ? ` · ${customer.email}` : ""}</small></span><span className="admin-customer-area">{customer.delivery_location || "No location yet"}</span><span aria-hidden="true">→</span></Link>)}</div>{rows.length === 100 && <p className="admin-list-note">Showing the latest 100 profiles.</p>}</div>
  </section></main></div>;
}
