import type { Metadata } from "next";
import { renderCheckout, type CheckoutSearch } from "./checkout-view";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Order your bed with a UGX 100,000 deposit or pay in full using Mobile Money.",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<CheckoutSearch> }) {
  return renderCheckout(await searchParams);
}
