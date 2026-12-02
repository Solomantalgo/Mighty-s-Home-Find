"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/supabase/server";
import { nextOrderStatuses } from "@/lib/order-summary";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const detail = (id: string, key: "error" | "notice", message: string) => `/admin/orders/${id}?${key}=${encodeURIComponent(message)}`;
function refresh(id: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
}

export async function reconcilePayment(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) redirect("/admin/login");
  const orderId = String(formData.get("orderId") || "");
  const paymentId = String(formData.get("paymentId") || "");
  const status = String(formData.get("status") || "");
  const note = String(formData.get("note") || "").trim();
  if (!uuid.test(orderId) || !uuid.test(paymentId)) redirect("/admin/orders");
  if (!["verified", "rejected"].includes(status) || note.length < 5 || note.length > 500) redirect(detail(orderId, "error", "Choose a decision and write a note of at least five characters."));
  const { data: payment } = await supabase.from("order_payments").select("order_id,status").eq("id", paymentId).maybeSingle();
  if (!payment || payment.order_id !== orderId || payment.status !== "pending") redirect(detail(orderId, "error", "This transfer is no longer pending."));
  const { data, error } = await supabase.from("order_payments")
    .update({ status, verification_note: note, verified_by: user.id })
    .eq("id", paymentId).eq("status", "pending").select("id").maybeSingle();
  if (error || !data) redirect(detail(orderId, "error", error?.message || "The payment decision was not saved."));
  refresh(orderId);
  redirect(detail(orderId, "notice", status === "verified" ? "Transfer verified." : "Transfer rejected."));
}

export async function recordPayment(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) redirect("/admin/login");
  const orderId = String(formData.get("orderId") || "");
  if (!uuid.test(orderId)) redirect("/admin/orders");
  const amount = Number(formData.get("amount"));
  const transactionId = String(formData.get("transactionId") || "").trim();
  if (!Number.isSafeInteger(amount) || amount <= 0 || transactionId.length < 4 || transactionId.length > 100) redirect(detail(orderId, "error", "Enter a valid amount and transaction ID."));
  const { error } = await supabase.from("order_payments").insert({ order_id: orderId, kind: "additional", amount_ugx: amount, transaction_id: transactionId, status: "pending", source: "staff", recorded_by: user.id });
  if (error) redirect(detail(orderId, "error", error.code === "23505" ? "That transaction ID is already recorded." : error.message));
  refresh(orderId);
  redirect(detail(orderId, "notice", "Transfer recorded as pending verification."));
}

export async function changeOrderStatus(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) redirect("/admin/login");
  const orderId = String(formData.get("orderId") || "");
  if (!uuid.test(orderId)) redirect("/admin/orders");
  const next = String(formData.get("status") || "");
  const reason = String(formData.get("reason") || "").trim();
  const { data: order } = await supabase.from("customer_orders").select("fulfilment_status").eq("id", orderId).maybeSingle();
  if (!order || !nextOrderStatuses[order.fulfilment_status]?.includes(next)) redirect(detail(orderId, "error", "That order status change is unavailable."));
  if (next === "cancelled" && reason.length < 5) redirect(detail(orderId, "error", "Add a cancellation reason of at least five characters."));
  const { data, error } = await supabase.from("customer_orders")
    .update({ fulfilment_status: next, status_changed_by: user.id, status_reason: reason || null })
    .eq("id", orderId).eq("fulfilment_status", order.fulfilment_status).select("id").maybeSingle();
  if (error || !data) redirect(detail(orderId, "error", error?.message || "The order status was not saved."));
  refresh(orderId);
  redirect(detail(orderId, "notice", "Order status updated."));
}
