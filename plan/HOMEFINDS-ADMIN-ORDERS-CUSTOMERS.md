# Home Finds: orders, payments, customers and sales

## Records and definitions

- **Customer profile:** created or reused when checkout saves an order, matched by a normalized phone number. Staff can create and edit profiles. An owner can delete a profile; the historic order keeps its contact and address snapshot.
- **Payment entry:** every Mobile Money transfer has an amount, transaction ID and independent pending, verified or rejected decision. The checkout creates the first entry. Staff can record subsequent transfers. A submitted ID is never counted as money collected until staff verify it against the receiving account.
- **Payment summary:** awaiting verification, payment issue, part paid, additional payment pending or paid in full is derived from the payment entries and the bed total. A verified UGX 100,000 deposit is part paid, never paid in full.
- **Order status:** awaiting payment → confirmed → processing → ready for dispatch → dispatched → delivered. Cancellation is available before dispatch with a reason. Confirmation needs a verified payment; delivery needs the entire bed price verified. Every transition records the staff member, date and reason.
- **Money collected:** sum of verified payment entries, regardless of order status, before any refunds. **Paid sales:** bed totals for fully paid, non-cancelled orders. **Outstanding balance:** bed totals less verified payments on non-cancelled orders. Pending and rejected transfers contribute zero to collected money. Delivery fees are not included in these figures because they are confirmed separately.

## Staff workflow

1. Admin → Orders shows new orders and separate payment and fulfilment labels.
2. Open an order to see its items, customer snapshot, payment ledger and status history.
3. Verify or reject a transfer with a note only after checking the provider record, amount and recipient. Record a later balance transfer with its transaction ID; verify it independently.
4. Move the order through allowed fulfilment states. The database prevents skipping stages and prevents delivery with an unpaid bed balance.
5. Admin → Customers supports search, create, edit and owner-only deletion. Orders remain for accounting history if a profile is deleted.
6. Overview and Orders show verified collections, fully paid sales and outstanding balances using the definitions above.

## Operational boundary

This is manual reconciliation. It does not connect to a Mobile Money provider or prove a transfer occurred. Refunds, delivery charges and cost of goods need separate ledgers before net revenue or profit can be reported. The figures are gross bed sales and verified cash collection, not profit.
