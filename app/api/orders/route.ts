import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getStorefrontCatalog } from "@/lib/storefront-catalog";
import { getCatalogueOptions } from "@/lib/catalogue-options";
import { checkoutConfig, whatsappLink } from "@/lib/checkout-config";

type SubmittedItem = { productId: string; sku: string; measurement: string; quantity: number };
type Payload = { name: string; phone: string; location: string; note?: string; items: SubmittedItem[]; choice: "deposit" | "full"; transactionId: string };

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host") && origin !== process.env.HOMEFINDS_SITE_URL) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || 0) > 20000) return Response.json({ error: "Order is too large." }, { status: 413 });
  let body: Payload;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid order." }, { status: 400 }); }
  if (!body || typeof body !== "object") return Response.json({ error: "Invalid order." }, { status: 400 });
  const name = String(body.name || "").trim();
  const phone = String(body.phone || "").trim();
  const location = String(body.location || "").trim();
  const note = String(body.note || "").trim();
  const transaction = String(body.transactionId || "").trim();
  if (name.length < 2 || name.length > 120 || !/^[+\d\s()-]{9,24}$/.test(phone) || location.length < 3 || location.length > 500 || note.length > 1000 || transaction.length < 4 || transaction.length > 100 || !/^[\w\s/-]+$/.test(transaction) || !["deposit", "full"].includes(body.choice) || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 20) {
    return Response.json({ error: "Check your contact, payment ID, and order details." }, { status: 400 });
  }
  const db = createSupabaseAdminClient();
  if (!db) return Response.json({ error: "Ordering is temporarily unavailable. Please contact us on WhatsApp." }, { status: 503 });
  try {
    const [catalogue, options] = await Promise.all([getStorefrontCatalog(), getCatalogueOptions()]);
    const items = body.items.map((entry) => {
      const product = catalogue.products.find((item) => item.id === entry.productId && item.managed);
      const variant = product?.saleVariants?.find((item) => item.sku === entry.sku);
      const size = options.sizes.find((item) => item.id === entry.measurement);
      if (!product || !variant || !size || !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 20) throw new Error("A bed option has changed. Please review your bag.");
      return { product_id: product.id, product_name: product.name, sku: variant.sku, design: variant.design, colour: variant.colour, size: size.label, quantity: entry.quantity, unit_price_ugx: size.price, line_total_ugx: size.price * entry.quantity };
    });
    const total = items.reduce((sum, item) => sum + item.line_total_ugx, 0);
    const amount = body.choice === "deposit" ? Math.min(checkoutConfig.depositUGX, total) : total;
    const reference = `HF-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const { error } = await db.rpc("create_customer_order", { p_reference: reference, p_name: name, p_phone: phone, p_location: location, p_note: note || null, p_items: items, p_total: total, p_choice: body.choice, p_amount: amount, p_transaction: transaction });
    if (error) {
      if (error.code === "23505") return Response.json({ error: "That payment ID has already been submitted. Contact us if you need help." }, { status: 409 });
      console.error("Order save failed:", error.code);
      return Response.json({ error: "Order could not be saved. Please try again." }, { status: 503 });
    }
    const lines = items.map((item) => `• ${item.product_name} — ${item.design}, ${item.colour}, ${item.size} × ${item.quantity}: UGX ${item.line_total_ugx.toLocaleString("en-UG")}`).join("\n");
    const message = `Hello Home Finds, I have submitted order ${reference}.\n\n${lines}\n\nBed total: UGX ${total.toLocaleString("en-UG")}\nPayment choice: ${body.choice === "deposit" ? "UGX 100,000 deposit" : "Full payment"}\nAmount sent: UGX ${amount.toLocaleString("en-UG")}\nBed balance before delivery: UGX ${(total - amount).toLocaleString("en-UG")}\nMoMo transaction ID: ${transaction}\nRecipient: ${checkoutConfig.momoReceivingName}, ${checkoutConfig.momoReceivingNumber}\n\nName: ${name}\nContact: ${phone}\nDelivery location: ${location}${note ? `\nNote: ${note}` : ""}\n\nPlease verify my payment and confirm the delivery fee and order.`;
    return Response.json({ reference, whatsappUrl: whatsappLink(message) }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Please review your bag." }, { status: 400 });
  }
}
