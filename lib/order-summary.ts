export type OrderPayment = {
  id: string;
  kind: "deposit" | "full" | "additional";
  amount_ugx: number;
  transaction_id: string;
  status: "pending" | "verified" | "rejected";
  source: string;
  verification_note: string | null;
  created_at: string;
  verified_at: string | null;
};

export function paymentSummary(total: number, payments: OrderPayment[]) {
  const verified = payments.reduce((sum, payment) => sum + (payment.status === "verified" ? payment.amount_ugx : 0), 0);
  const pending = payments.reduce((sum, payment) => sum + (payment.status === "pending" ? payment.amount_ugx : 0), 0);
  const due = Math.max(0, total - verified);
  const rejected = payments.some((payment) => payment.status === "rejected");
  const label = due === 0 ? "Paid in full" : verified > 0 && pending > 0 ? "Further payment pending" : verified > 0 ? "Part paid" : pending > 0 ? "Awaiting verification" : rejected ? "Payment issue" : "Awaiting payment";
  return { verified, pending, due, label };
}

export const orderStatusLabels: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Preparing",
  ready_for_dispatch: "Ready for dispatch",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const nextOrderStatuses: Record<string, string[]> = {
  awaiting_payment: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready_for_dispatch", "cancelled"],
  ready_for_dispatch: ["dispatched", "cancelled"],
  dispatched: ["delivered"],
};
