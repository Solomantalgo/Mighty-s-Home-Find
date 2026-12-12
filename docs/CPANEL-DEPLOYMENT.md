# cPanel deployment

GitHub Actions builds Home Finds on every push to `main` with Node.js `22.23.5` and `next build --webpack`. It publishes the production runtime to the generated `cpanel-deploy` branch, then connects to cPanel over SSH and tells the existing clone to fetch that runtime. cPanel does not run the Next.js build. The deployment updates `tmp/restart.txt` after a new build is checked out so Passenger restarts the app.

The shared [historical cPanel troubleshooting record](https://github.com/Solomantalgo/Agentworkflow/blob/main/tools/deployment/cpanel/HOMEFINDS-CPANEL-DEPLOYMENT.md) explains the original SSH and Passenger failures. This file is the current Home Finds operations guide.

## cPanel Node.js application

Configure **Setup Node.js App** for the main domain:

- Node.js version: `22.23.5`
- Mode: `Production`
- Application URL: `mightyhomefinds.com` at `/`
- Application root: `homefinds` (the directory containing `package.json`, `app/`, `public/`, and `passenger.cjs`)
- Startup file: `passenger.cjs`
- This CloudLinux/LiteSpeed host routes Node.js apps through a LiteSpeed application socket and does not provide `PORT`. `passenger.cjs` uses the socket when `PORT` is absent and uses a TCP port when another Passenger host provides one.

The cPanel home directory is `/home2/mightyhomefinds`; the app and cloned Git repository are `/home2/mightyhomefinds/homefinds`.

## Enable GitHub Actions SSH deployment

1. In cPanel, open **SSH Access → Manage SSH Keys**. Generate a dedicated deployment key pair there, or import the public key generated for this workflow. Authorize the public key. Keep the private key private; it belongs only in a GitHub Actions secret.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:

   - `CPANEL_SSH_HOST`: `cloud207.cloudwebhosting.com` (confirmed with `hostname -f` in cPanel Terminal).
   - `CPANEL_SSH_PORT`: `37980` (previously confirmed as the working SSH port for this server).
   - `CPANEL_SSH_USER`: `mightyhomefinds` (the username shown by this account's cPanel Terminal prompt).
   - `CPANEL_SSH_PRIVATE_KEY`: the private key corresponding to the authorized public key. Include the full key text, including its begin/end lines.
   - `CPANEL_SSH_KEY_PASSPHRASE`: the passphrase used when this private key was generated. The workflow decrypts its temporary runner copy for the SSH connection; it does not change the cPanel key.
   - `CPANEL_SSH_KNOWN_HOSTS`: the verified SSH host-key line for this host and port. Obtain it with `ssh-keyscan -p <port> <host>` and verify its fingerprint with the hosting provider before saving it. For a non-default port, the known-hosts entry must use the `[host]:port` format returned by `ssh-keyscan`.

   Do not paste private keys or secret values into chat, commits, or project files.
3. Remove or disable the temporary cPanel cron job used for deployment once the SSH workflow succeeds. Do not leave two deployment mechanisms active.
4. Push a commit to `main`, or run **Actions → Build and deploy Home Finds to cPanel → Run workflow**. The workflow should show build, runtime-branch publish, SSH pull, and Passenger restart steps.

The SSH deployment uses the cPanel clone's existing public GitHub remote and checks out the generated `cpanel-deploy` runtime. It preserves untracked server files such as `node_modules` and environment files. The private key and host key are supplied as GitHub secrets; host checking is strict.

## Dependency changes

The deployment preserves server `node_modules`. If `package.json` or `package-lock.json` changes, use the cPanel Node.js App's **Run NPM Install** action with Node.js `22.23.5` after deployment, then restart the app. The production Next.js build runs in GitHub Actions to avoid cPanel build-memory limits.

## Current product state

The storefront and admin use Supabase for catalogue, staff authentication, customers, orders, and payment records. The checkout records manual Mobile Money transaction IDs; staff verify transfers against the receiving account before recording collection. Payment collection is not automatically verified by the application. There is no live stock reservation or automatic provider payment integration documented here. The sections below describe the current runtime variables, migrations, payment review, and operational checks; confirm them in the live environment before taking orders.

## Supabase catalogue admin

### Dated design batches

New matched bed designs are sourced from `Designs/` using the convention in [Designs/README.md](../Designs/README.md). The deployment runs `scripts/prepare-dated-designs.cjs` before building, producing compressed WebP assets and an index. When the cPanel runtime first serves the site, it imports complete new designs into Supabase and publishes them. The 2026-12-01 batch is classified as Double Beds. Its available finishes are Black, Gold, and Ivory / Cream, used across the storefront and Admin. The eleven original concept listings and the earlier test listing are archived only after the new designs import successfully; their records and media remain for history. Apply migration `202612010001` so the server-only `SUPABASE_SECRET_KEY` can write catalogue rows. If that key is absent from cPanel, a signed-in staff member's first Admin visit can complete the import; unattended publication requires the key. New local files must be committed and pushed before cPanel can see them. Do not upload only to a local Admin session and expect the shared Supabase image URLs to work in production.

The admin dashboard uses Supabase Auth and PostgreSQL for staff access and catalogue records. Product and configurator image files are stored on cPanel, not Supabase Storage. In cPanel **Setup Node.js App → Environment variables**, set `HOMEFINDS_MEDIA_DIR=/home2/mightyhomefinds/homefinds-media`, then restart Passenger. This folder is outside the deployed app checkout, so GitHub deployments do not replace uploaded files. Production uploads now fail closed if the variable is missing, relative, or inside the checkout. Confirm the app user can create and write the directory, read uploaded files through `/media/...`, and that the hosting backup includes this directory; those host checks have not been completed in this workspace. Local development uses the git-ignored `.local-media/` folder. Existing bundled assets remain in `public/assets/` until their managed replacements are ready.

Configure Supabase Auth and PostgreSQL credentials for staff access and catalogue records; product images are stored on cPanel as described above. Configure `SUPABASE_URL` and `SUPABASE_ANON_KEY` (publishable/anon key only) as cPanel runtime variables. Staff invitations and Auth Admin operations also require `SUPABASE_SECRET_KEY`, the current Supabase server-only secret key (`sb_secret_…`). The app accepts the legacy `SUPABASE_SERVICE_ROLE_KEY` name as a fallback during migration. Keep either key server-only: never add it to browser code, a `NEXT_PUBLIC_` variable, GitHub Actions, or a committed file. The staff screen is owner-only. There is no public sign-up route.

The Home Finds Supabase project is currently named `solomon.billionairesurge@gmail.com's Project` in the `HomeFind's` organization, region `eu-west-2`, project ref `gsfphkotxfkwcsetsbvu` (`https://gsfphkotxfkwcsetsbvu.supabase.co`). The catalogue migration `202611240001_catalogue_admin.sql` has been applied to this project. The generated project ref is not a secret; the CLI's local link is ignored and must be recreated on another workstation.

### Storefront catalogue source

The storefront reads published Supabase products, and product and category edits in Admin are saved there. Migration `202611250001_import_storefront_drafts.sql` originally imported six categories and eleven existing bed designs as drafts. Migration `202611250008_publish_original_catalogue.sql` attached the 126 frame/dressed image pairs already used by the prototype and published those eleven managed records. They now appear in Admin as published and on the live storefront. The image files are bundled in `public/assets/bed-catalog-variants/` and served by cPanel; newly uploaded images use `HOMEFINDS_MEDIA_DIR`. Checkout uses the shared size price list. Image-size tokens in the imported pairs describe the pictured frame and are separate from the three checkout measurements. Internal legacy SKUs and stored variant prices are compatibility fields, not shopper-facing prices.

### Supabase database migrations

Schema changes are version-controlled under `supabase/migrations/` and deployed with the Supabase CLI. Do not make schema changes to the hosted project in the SQL/Table Editor; doing so bypasses migration history and can make later pushes fail. The repository includes `supabase/config.toml`; the local Supabase CLI link is intentionally not committed.

1. Install/use Supabase CLI v3.3 or later and authenticate with `npx supabase login` (the access token is stored by the CLI, not in the repository).
2. Link this checkout to the confirmed project with `npx supabase link --project-ref gsfphkotxfkwcsetsbvu`.
3. Review the target and pending migration list with `npx supabase migration list --remote`, then preview pending SQL with `npx supabase db push --dry-run --remote`.
4. After confirming the target project and preview, apply with `npx supabase db push --remote`. The CLI asks for confirmation. Do not use `--yes` for production unless the operator explicitly intends to apply the listed changes.

For each future schema change, add a new timestamped SQL migration (for example, `npx supabase migration new add_variant_dimensions`), review it, and push it through this workflow. Never edit a migration that has already been applied to a shared/production project; add a new migration instead. Agents may prepare and review migration files, but must not push schema changes to production without explicit authorization for that push. The existing catalogue migration also creates a legacy Supabase Storage bucket, but new admin uploads use the cPanel media folder. Confirm project backup/retention settings before uploading production assets.

The catalogue migration is applied, but the production cPanel runtime still needs `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and the settings below. Do not deploy expecting staff invitations to work until the migration and project configuration are complete.

### Staff invitations and owner setup

1. Apply and review `202611240002_staff_management.sql` with the migration workflow above. It adds staff status/email fields, owner-only staff RLS, an active-accepted staff authorization gate, audit events, and database protection against removing the last active owner. It will stop if an existing staff profile has no matching Auth email; resolve that account before retrying.
2. In cPanel **Setup Node.js App → Environment variables**, add:
   - `SUPABASE_SECRET_KEY`: create/reveal the project’s secret key (`sb_secret_…`) in Supabase **Project Settings → API Keys**. This is read only in server modules for Auth Admin operations. Do not copy its value into source control, a `NEXT_PUBLIC_` variable, a GitHub secret, or a client component. Restart the Passenger application after saving.
   - `HOMEFINDS_SITE_URL=https://mightyhomefinds.com` (use the canonical HTTPS storefront origin).
3. In Supabase **Authentication → URL Configuration**, set the site URL to `https://mightyhomefinds.com`. Default invitation links return to this URL, where the app establishes the staff session and opens password setup. The custom token-hash template below also works.
4. In **Authentication → Email Templates → Invite user**, set the link to the SSR confirmation route so the token is verified and stored in the staff member’s session cookie. For example:

   ```html
   <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/admin/invite/accept">Accept invitation</a>
   ```

   Confirm the project’s email sender, invite template, and expiry settings before sending live invitations. Do not use a template that exposes the service-role secret or sends the raw token to application logs.
5. Provision the first owner. First create the owner’s Auth user in Supabase **Authentication → Users → Add user** with an email and a temporary password, then open **SQL Editor** and run the following after replacing the two example values. This inserts catalogue access for that existing Auth user; it does not create a password or send an invitation:

   ```sql
   insert into public.staff_profiles (user_id, email, display_name, role, is_active, invitation_status)
   select id, email, 'Home Finds Owner', 'owner', true, 'accepted'
   from auth.users
   where lower(email) = lower('owner@example.com')
   on conflict (user_id) do nothing;
   ```

   Check that exactly one profile was added and sign in at `/admin/login`. Keep at least two active accepted owners before deactivating or demoting an owner. Database triggers reject removal of the final active owner, including a self-change.
6. Owners can invite `owner` or `catalogue_admin` staff at `/admin/staff`. New staff set their password through the email invitation. Revoke blocks the pending Auth user and records a revoked status. Resend rotates the pending Auth user and sends a fresh invitation link; this invalidates the old link. Role changes, deactivation, invites, revokes and resends are recorded in the existing catalogue audit log.

Review migration status with `npx supabase migration list --linked` before applying any further schema changes. Staff invitations require the server-side secret key and the Supabase Auth settings described above.

### Manual orders and payment review (December 2026)

The `202612020001`–`202612020003` migrations create customer orders, a payment decision log, staff-only access, and explicit privileges for the server-side Supabase secret key. They were pushed to the linked Home Finds project. Keep `SUPABASE_SECRET_KEY` in the cPanel Node.js runtime; the public order endpoint uses it on the server only. Restart Passenger after changing runtime variables.

Customers pay a UGX 100,000 deposit or the full bed amount to **Stacey Nakanwagi, 256760592364**. They enter only the Mobile Money transaction ID. The server stores the order as pending and prepares a WhatsApp message to **0778896804** with the order reference, bed choices, amount, transaction ID and delivery details. Staff compare the transfer with the receiving account and record a verification note in `/admin/orders`. Delivery cost is confirmed separately; a verified deposit does not mean the remaining balance has been paid.

Before taking live orders, submit a controlled test through all three checkout pages, confirm it appears in Admin as pending, and confirm the WhatsApp draft opens with all details. Do not mark a payment verified without a matching provider record. See [the order and SEO plan](../plan/HOMEFINDS-ORDER-PAYMENT-SEO.md) for the flow and remaining operational checks.

### Customer profiles, balances and order progress

Migrations `202612020004_customers_payments_fulfilment.sql` and `202612020005_admin_sales_metrics.sql` are applied to the linked project. New checkout orders create or link a customer profile by normalized phone number. Staff can create and edit profiles in `/admin/customers`; owners can delete a profile without removing historic order snapshots. A repeat order with the same phone links to the existing profile. If a customer's phone changes, update the profile deliberately; historic order contact details stay as submitted.

Each order now has a payment ledger. Its initial deposit or full-payment transaction remains **pending** until staff check the actual receiving account. Staff can record further transaction IDs and amounts, then verify or reject each transfer with a note. The interface derives **part paid**, **further payment pending**, and **paid in full** from the verified amounts. A verified UGX 100,000 deposit does not mark the bed fully paid. The amount owed is the bed total minus verified payments; delivery fees are arranged separately. A transaction ID or WhatsApp message alone is never proof of collection.

Order fulfilment has its own history: **awaiting payment → confirmed → processing → ready for dispatch → dispatched → delivered**. Staff may cancel before dispatch with a reason. Confirmation requires at least one verified transfer; delivery requires the entire bed amount verified. This is enforced in PostgreSQL as well as in the dashboard.

The Admin overview and `/admin/orders` show verified gross receipts, fully paid bed sales, outstanding bed balances, and transfers waiting for review. These are different measures. Gross receipts include verified transfers on orders that may later be cancelled and do not deduct refunds. Fully paid bed sales exclude cancelled orders. The numbers are not net profit and do not include delivery fees, costs, or any refund transactions. Refund accounting needs its own workflow before those figures can be described as net revenue.

The Next.js app uses `app/favicon.ico`, `app/icon.png`, and `app/apple-icon.png` copied from the branded files in `favicon/`.
