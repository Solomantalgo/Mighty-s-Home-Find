import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, PackagePlus, Package, FilePenLine, Tags } from "lucide-react";
import { requireAdmin } from "@/lib/supabase/server";
import { AdminHeaderBrand, AdminNav } from "@/app/admin/products/page";
import { formatUGX } from "@/lib/sample-data";

export const dynamic = "force-dynamic";

export default async function AdminOverview() {
  const { supabase, user, error } = await requireAdmin();
  if (!user || !supabase) redirect("/admin/login");
  const [{ count: productsCount }, { count: draftsCount }, { count: categoryCount }, { data: recent }, { data: metricsData, error: metricsError }] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "draft"),
    supabase.from("categories").select("id", { count: "exact", head: true }),
    supabase.from("products").select("id,name,status,updated_at").neq("status", "archived").order("updated_at", { ascending: false }).limit(5),
    supabase.rpc("admin_sales_metrics"),
  ]);
  const metrics = metricsData as { collected_ugx: number; paid_sales_ugx: number; outstanding_ugx: number; payments_to_review: number; orders_awaiting_payment: number; customers: number } | null;
  return <div className="admin-shell">
    <AdminNav active="Overview" isOwner={user.role === "owner"}/>
    <main className="admin-main">
      <header className="admin-topbar"><div><span className="admin-kicker">CATALOGUE</span><h1>Overview</h1></div><div className="admin-topbar-end"><AdminHeaderBrand/></div></header>
      <section className="admin-content"><div className="admin-welcome"><div><span className="admin-kicker">YOUR SHOP, AT A GLANCE</span><h2>Good to see you.</h2><p>Review payments, orders, customers and the catalogue.</p></div><Link className="admin-primary admin-link-button" href="/admin/orders">Review orders <ArrowRight size={17}/></Link></div>
        {error && <div className="admin-alert">{error}</div>}
        {metricsError && <div className="admin-alert">Sales figures are unavailable: {metricsError.message}</div>}
        <div className="admin-money-grid"><article><span>Verified money collected</span><strong>{metrics ? formatUGX(metrics.collected_ugx) : "—"}</strong><small>Gross receipts, before refunds</small></article><article><span>Fully paid bed sales</span><strong>{metrics ? formatUGX(metrics.paid_sales_ugx) : "—"}</strong><small>Non-cancelled orders</small></article><article><span>Outstanding bed balances</span><strong>{metrics ? formatUGX(metrics.outstanding_ugx) : "—"}</strong><small>Not including delivery fees</small></article><article><span>Transfers to review</span><strong>{metrics?.payments_to_review ?? "—"}</strong><small><Link href="/admin/orders">Open orders →</Link></small></article></div>
        <div className="admin-stat-grid"><article><span className="admin-stat-icon"><Package size={19}/></span><span>Published listings</span><strong>{productsCount ?? 0}</strong><small>Visible to shoppers</small></article><article><span className="admin-stat-icon"><FilePenLine size={19}/></span><span>Draft listings</span><strong>{draftsCount ?? 0}</strong><small>Not visible to shoppers</small></article><article><span className="admin-stat-icon"><Tags size={19}/></span><span>Categories</span><strong>{categoryCount ?? 0}</strong><small>Manage your product groups</small></article></div>
        <section className="admin-panel"><div className="admin-panel-head"><div><h2>Recently updated</h2><p>Latest catalogue changes</p></div><Link href="/admin/products">All products <ArrowRight size={15}/></Link></div>{recent?.length ? <div className="admin-recent-list">{recent.map((product) => <Link key={product.id} href={`/admin/products/${product.id}`}><span><b>{product.name}</b><small>{new Date(product.updated_at).toLocaleDateString()}</small></span><em className={`status-pill status-${product.status}`}>{product.status}</em></Link>)}</div> : <div className="admin-empty"><PackagePlus size={22}/><b>No catalogue listings yet</b><span>Add the products and images your team has confirmed.</span><Link href="/admin/products/new">Create your first listing <ArrowRight size={14}/></Link></div>}</section>
      </section>
    </main>
  </div>;
}
