"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireOwner } from "@/lib/supabase/server";
import { normalizeCustomerPhone } from "@/lib/customer-phone";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const feedback = (id: string, key: "error" | "notice", message: string) => `/admin/customers/${id}?${key}=${encodeURIComponent(message)}`;
function values(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const delivery_location = String(formData.get("location") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  const phone_normalized = normalizeCustomerPhone(phone);
  if (name.length < 2 || name.length > 120 || !phone_normalized || phone.length > 24 || email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || delivery_location.length > 500 || notes.length > 2000) return null;
  return { name, phone, phone_normalized, email: email || null, delivery_location: delivery_location || null, notes: notes || null };
}

export async function createCustomer(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) redirect("/admin/login");
  const customer = values(formData);
  if (!customer) redirect("/admin/customers?error=Check+the+name%2C+phone+and+other+details.");
  const { data, error } = await supabase.from("customers").insert(customer).select("id").single();
  if (error || !data) redirect(`/admin/customers?error=${encodeURIComponent(error?.code === "23505" ? "A profile with that phone number already exists." : error?.message || "Could not create customer.")}`);
  revalidatePath("/admin/customers");
  redirect(feedback(data.id, "notice", "Customer profile created."));
}

export async function updateCustomer(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) redirect("/admin/login");
  const id = String(formData.get("id") || "");
  if (!uuid.test(id)) redirect("/admin/customers");
  const customer = values(formData);
  if (!customer) redirect(feedback(id, "error", "Check the name, phone and other details."));
  const { data, error } = await supabase.from("customers").update(customer).eq("id", id).select("id").maybeSingle();
  if (error || !data) redirect(feedback(id, "error", error?.code === "23505" ? "That phone number belongs to another profile." : error?.message || "Could not save customer."));
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${id}`);
  redirect(feedback(id, "notice", "Customer profile updated."));
}

export async function deleteCustomer(formData: FormData) {
  const { supabase, user } = await requireOwner();
  if (!supabase || !user) redirect("/admin/login");
  const id = String(formData.get("id") || "");
  if (!uuid.test(id)) redirect("/admin/customers");
  if (String(formData.get("confirm") || "") !== "delete") redirect(feedback(id, "error", "Confirm profile deletion first."));
  const { error } = await supabase.from("customers").delete().eq("id", id);
  if (error) redirect(feedback(id, "error", error.message));
  revalidatePath("/admin/customers");
  revalidatePath("/admin/orders");
  redirect("/admin/customers?notice=Customer+profile+deleted.+Historic+orders+remain.");
}
