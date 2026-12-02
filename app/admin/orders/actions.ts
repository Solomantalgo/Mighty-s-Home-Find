"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/server";

export async function reconcileOrder(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) throw new Error("Staff access required.");
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  const note = String(formData.get("note") || "").trim();
  if (!/^[0-9a-f-]{36}$/.test(id) || !["verified", "rejected"].includes(status) || note.length < 5 || note.length > 500) throw new Error("Select a decision and enter a verification note.");
  const { error } = await supabase.from("customer_orders").update({ payment_status: status, verification_note: note, verified_by: user.id }).eq("id", id).eq("payment_status", "pending");
  if (error) throw new Error(error.message);
  revalidatePath("/admin/orders");
}
