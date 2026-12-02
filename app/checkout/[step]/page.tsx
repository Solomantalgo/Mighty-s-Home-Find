import { notFound } from "next/navigation";
import { renderCheckout, type CheckoutSearch } from "../checkout-view";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };
export default async function CheckoutStepPage({ params, searchParams }: { params: Promise<{ step: string }>; searchParams: Promise<CheckoutSearch> }) {
  const [route, query] = await Promise.all([params, searchParams]);
  if (route.step !== "details" && route.step !== "payment" && route.step !== "review") notFound();
  return renderCheckout(query, route.step);
}
