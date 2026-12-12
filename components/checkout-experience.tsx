"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy, MessageCircle } from "lucide-react";
import { MobileNav } from "@/components/mobile-nav";
import { SiteHeader } from "@/components/site-header";
import { useCart, type CartItem } from "@/components/cart-provider";
import { bedMeasurements, formatUGX, products } from "@/lib/sample-data";
import { checkoutConfig, whatsappLink } from "@/lib/checkout-config";

type Step = "details" | "payment" | "review";
type Details = { name: string; phone: string; location: string; note: string; choice: "deposit" | "full" };
const STORAGE_KEY = "homefinds-checkout-details-v1";
const initialDetails: Details = { name: "", phone: "", location: "", note: "", choice: "deposit" };

export function CheckoutExperience({ initialItem, sharedSizes = bedMeasurements, step = "details" }: {
  initialItem: CartItem | null;
  sharedSizes?: readonly { id: string; label: string; price: number }[];
  step?: Step;
}) {
  const router = useRouter();
  const cart = useCart();
  const [details, setDetails] = useState<Details>(initialDetails);
  const [paymentId, setPaymentId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmation, setConfirmation] = useState<{ reference: string; whatsappUrl: string } | null>(null);
  useEffect(() => {
    let frame = 0;
    try { const saved = sessionStorage.getItem(STORAGE_KEY); if (saved) frame = requestAnimationFrame(() => setDetails({ ...initialDetails, ...JSON.parse(saved) })); } catch {}
    return () => cancelAnimationFrame(frame);
  }, []);
  function updateDetails(next: Details) { setDetails(next); try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {} }
  const sourceItems = cart.items.length ? cart.items : initialItem ? [initialItem] : [];
  const items = sourceItems.flatMap((item) => {
    const product = products.find((entry) => entry.id === item.productId);
    const name = item.productName ?? product?.name;
    const image = item.dressedImage ?? item.image ?? product?.dressed;
    const size = sharedSizes.find((entry) => entry.id === item.measurement);
    if (!name || !size || !image) return [];
    return [{ item, name, image, size, finish: item.finishName ?? product?.finishes.find((entry) => entry.id === item.finishId)?.name ?? item.finishId, total: size.price * item.quantity }];
  });
  const total = items.reduce((sum, item) => sum + item.total, 0);
  const amount = details.choice === "deposit" ? Math.min(checkoutConfig.depositUGX, total) : total;
  const stepIndex = { details: 1, payment: 2, review: 3 }[step];
  function next(path: Step) { setError(""); router.push(`/checkout/${path}${window.location.search}`); }
  function continueDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!details.name.trim() || !details.phone.trim() || !details.location.trim()) { setError("Enter your name, contact number, and delivery location."); return; }
    next("payment");
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentId.trim()) { setError("Enter the transaction ID from your Mobile Money message."); return; }
    if (items.some(({ item }) => !item.sku)) { setError("This bed choice is no longer available. Please choose it again from the product page."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...details, transactionId: paymentId.trim(), items: items.map(({ item }) => ({ productId: item.productId, sku: item.sku, measurement: item.measurement, quantity: item.quantity })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to submit your order.");
      setConfirmation(result);
      cart.clearCart();
      try { sessionStorage.removeItem(STORAGE_KEY); } catch {}
      window.open(result.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to submit your order."); }
    finally { setBusy(false); }
  }
  return <>
    <SiteHeader />
    <main className="checkout-page checkout-flow">
      <div className="checkout-heading"><Link href="/"><ArrowLeft size={16}/> Continue shopping</Link><span>HOME FINDS CHECKOUT</span><h1>{confirmation ? "Order received" : step === "details" ? "Your order details" : step === "payment" ? "Choose how to pay" : "Review and send"}</h1><p>{confirmation ? "Your payment is awaiting our verification." : "Three short steps to request your bed."}</p></div>
      {confirmation ? <section className="checkout-main-card checkout-done" role="status"><Check size={30}/><h2>{confirmation.reference}</h2><p>Your order is saved. Send the prepared WhatsApp message so we can verify your Mobile Money transaction and confirm delivery.</p><a className="checkout-primary" href={confirmation.whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/> Send order on WhatsApp</a><p>Payment status: pending verification. Keep your transaction ID until we confirm it.</p></section> : <>
        <nav className="checkout-step-nav" aria-label="Checkout steps">{(["details","payment","review"] as Step[]).map((value, index) => <span key={value} className={index + 1 === stepIndex ? "active" : ""}>{index + 1}. {value === "details" ? "Details" : value === "payment" ? "Payment" : "Review"}</span>)}</nav>
        {!cart.ready ? <section className="checkout-main-card" aria-busy="true">Loading your bag…</section> : items.length === 0 ? <section className="checkout-main-card"><h2>Your bag is empty</h2><Link href="/#shop">Browse beds</Link></section> : <div className="checkout-flow-grid"><section className="checkout-main-card">
          {step === "details" && <form className="checkout-step-form" onSubmit={continueDetails}><h2>Where can we reach you?</h2><label>Full name<input required autoComplete="name" value={details.name} onChange={e => updateDetails({ ...details, name: e.target.value })}/></label><label>Contact number<input required type="tel" autoComplete="tel" value={details.phone} onChange={e => updateDetails({ ...details, phone: e.target.value })}/></label><label>Delivery location<input required autoComplete="street-address" value={details.location} onChange={e => updateDetails({ ...details, location: e.target.value })} placeholder="Area, street or landmark"/></label><label>Order note (optional)<textarea value={details.note} onChange={e => updateDetails({ ...details, note: e.target.value })} placeholder="Access instructions or questions"/></label><button className="checkout-primary">Continue to payment</button></form>}
          {step === "payment" && <div className="checkout-step-form"><h2>Pay a deposit or the full amount</h2><p>A UGX 100,000 deposit starts your order. The balance is due before delivery after we confirm the details.</p><div className="checkout-payment-choices"><label className={details.choice === "deposit" ? "selected" : ""}><input type="radio" name="choice" checked={details.choice === "deposit"} onChange={() => updateDetails({ ...details, choice: "deposit" })}/><span><b>Pay deposit</b><small>{formatUGX(Math.min(checkoutConfig.depositUGX, total))} now · {formatUGX(total - Math.min(checkoutConfig.depositUGX, total))} later</small></span></label><label className={details.choice === "full" ? "selected" : ""}><input type="radio" name="choice" checked={details.choice === "full"} onChange={() => updateDetails({ ...details, choice: "full" })}/><span><b>Pay in full</b><small>{formatUGX(total)} now</small></span></label></div><div className="checkout-receiver"><small>Mobile Money receiving account</small><strong>{checkoutConfig.momoReceivingName}</strong><span>{checkoutConfig.momoReceivingNumber}</span><button type="button" onClick={async () => { await navigator.clipboard.writeText(checkoutConfig.momoReceivingNumber); setCopied(true); }}><Copy size={15}/>{copied ? "Copied" : "Copy number"}</button></div><p>Send <b>{formatUGX(amount)}</b> to the recipient above. Check that the name matches before you confirm the transfer. Keep the transaction ID from the payment message.</p><div className="checkout-form-actions"><button className="checkout-secondary" type="button" onClick={() => next("details")}>Back</button><button className="checkout-primary" type="button" onClick={() => next("review")}>Continue to review</button></div></div>}
          {step === "review" && <form className="checkout-step-form" onSubmit={submit}><h2>Check your order</h2><div className="checkout-review-list"><p><b>Name</b><span>{details.name || "Add your name in Details"}</span></p><p><b>Contact</b><span>{details.phone || "Add a number in Details"}</span></p><p><b>Delivery</b><span>{details.location || "Add a location in Details"}</span></p><p><b>Payment</b><span>{details.choice === "deposit" ? "Deposit" : "Full amount"} · {formatUGX(amount)}</span></p></div><label>Mobile Money transaction ID<input required autoComplete="off" value={paymentId} onChange={e => setPaymentId(e.target.value)} placeholder="From your payment confirmation message"/></label><p>We will save your order and open a WhatsApp message containing your bed choices, amount, transaction ID, and delivery details. We verify payments manually before confirming an order.</p>{error && <p role="alert" className="checkout-form-error">{error}</p>}<div className="checkout-form-actions"><button className="checkout-secondary" type="button" onClick={() => next("payment")}>Back</button><button className="checkout-primary" disabled={busy || !details.name || !details.phone || !details.location}>{busy ? "Saving your order…" : "Save order and open WhatsApp"}</button></div></form>}
          {step !== "review" && error && <p role="alert" className="checkout-form-error">{error}</p>}
        </section><aside className="checkout-main-card checkout-summary"><h2>Your beds</h2>{items.map(({ item,name,image,size,finish,total:lineTotal }) => <div className="checkout-summary-item" key={item.key}><Image src={image} alt="" width={68} height={68}/><span><b>{name}</b><small>{size.label} · {finish} · Qty {item.quantity}</small></span><strong>{formatUGX(lineTotal)}</strong></div>)}<div className="checkout-summary-total"><span>Order total</span><b>{formatUGX(total)}</b></div><p>Delivery fee and timing will be confirmed for your location. Any delivery charge is separate from the bed total.</p><a href={whatsappLink("Hello Home Finds, I have a question about my bed order.")} target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a></aside></div>}
      </>}
    </main><MobileNav/>
  </>;
}
