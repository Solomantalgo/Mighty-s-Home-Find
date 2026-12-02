# Home Finds: storefront, checkout, and payment operations

## Current site

Mighty’s Home Finds is a Next.js storefront hosted on cPanel Passenger. Supabase stores the published bed catalogue, shared checkout size prices, staff accounts, and admin data. Product media is served from the site and a persistent cPanel media directory. Customers can browse bed designs, frame and dressed views, sizes and colours, and add beds to a browser bag. The admin dashboard manages catalogue, staff and, with this change, manual order payment review.

## Customer order flow

1. **Details:** name, contact number, delivery location and optional note. The bag shows each bed, colour, size, quantity and price.
2. **Payment:** default to a UGX 100,000 deposit, capped at the order total, or allow full payment. Display Mobile Money recipient **Stacey Nakanwagi, 256760592364**. The balance is due before delivery. Confirm delivery charges separately.
3. **Review:** show the order summary and ask only for the Mobile Money transaction ID. The server validates the current published catalogue and shared prices, saves the order with payment pending, and opens a prepared WhatsApp message to **0778896804** (`256778896804`). The message includes the order reference, bed details, contact and location, total, amount sent, balance and transaction ID. The confirmation page keeps a resend link in case the browser blocks the new tab.

Submitting an ID or sending a WhatsApp message never marks payment verified. Staff must compare the transaction with the Mobile Money account, amount and recipient, then record a decision and note in Admin → Orders. The record retains its original order and payment snapshots. No payer phone is requested.

## SEO

Use the canonical HTTPS domain, descriptive home and product metadata, social share metadata, a product sitemap and robots rules that keep admin, checkout, auth and API routes out of search results. The favicon and touch icon come from `Designs/whatsapp-profile-samples/01-classic-cream.png`.

## Operational checks

Apply the new `202612020001_manual_orders.sql` migration with the linked Supabase project. Verify `SUPABASE_SECRET_KEY` is available to the cPanel server (never the browser), restart Passenger, submit a real test order without transferring money, and confirm it appears as pending in Admin → Orders. For a payment verification test, use a known transaction and verify it against the provider record before marking it verified. Confirm the WhatsApp draft opens with all details on desktop and mobile.

The order total currently excludes any delivery fee; staff confirm delivery cost before final fulfilment. This should be made explicit in customer communication and reporting. Payment reconciliation is manual; no gateway or webhook is connected.
