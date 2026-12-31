# Harvest Basket — Nigeria’s food marketplace

A modern Next.js storefront for discovering Nigerian foodstuffs, comparing catalogue prices and building a shopping basket. The catalogue is loaded from Supabase when configured, with bundled sample data as an automatic fallback. The existing Supabase admin dashboard and product detail pages are preserved.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Storefront features

- Sticky responsive navigation with search, category links and a shopping-list badge.
- 12 clickable shopping categories and a filterable, searchable product catalogue.
- Product cards show the lowest listed seller price within the selected city/state, plus **Add to Cart**, **Save**, price-alert and **View Details** actions.
- Market Finder lists only sellers present in the catalogue. It does not claim that a seller or location is independently verified.
- Saved items are kept in the current browser for guests and in the signed-in customer's Supabase wishlist for customer accounts.
- My Shopping List and its budget persist in `localStorage` and support quantity changes, removal and a copyable enquiry.
- On the connected Supabase catalogue, customers can choose a seller and submit a pending order request. Sellers confirm availability, price and delivery fees before Paystack checkout becomes available. The private order confirmation shows the verified payment status.
- Optional price-drop notifications use the browser's Notifications API and verified price observations. They are stored on this device and checked while the site is open or when it is revisited; they are not background/email alerts.
- Product pages and the homepage show 7- and 30-day charts only for verified observations from the same seller; timestamped recent verified updates also appear on the homepage.
- Bundled fallback prices are explicitly illustrative and cannot be ordered. The connected Supabase catalogue is used for orders, and the database rechecks its seller prices at submission.
- Customers can submit reviews and product price reports. Reviews are displayed only after moderation; sample testimonials are not shown.
- Privacy Policy and Terms dialogs are available in the footer.

## Connect Supabase

1. Create a Supabase project at https://supabase.com/dashboard.
2. In **SQL Editor**, run `supabase/schema.sql`.
3. Then run `supabase/seed.sql`. This loads 7 categories, 31 products, 93 seller rows and 3 sample testimonials. Re-running the seed resets those tables.
4. Copy `.env.example` to `.env.local` and fill in your project values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

5. Restart `npm run dev`. The storefront will display current seller listings; customers should confirm price and availability before ordering.

The public tables have Row Level Security enabled with public `select` policies. Write access is only granted to allowlisted admin users (see below).

If the environment variables are missing, invalid, or the fetch fails, the site automatically uses the bundled catalogue in `data/catalog.js`, so it never renders blank.

### Optional public contact details

```bash
# Set only details you want shown publicly. Admin-configured site settings take precedence.
NEXT_PUBLIC_CONTACT_EMAIL=
NEXT_PUBLIC_CONTACT_PHONE=
NEXT_PUBLIC_WHATSAPP_NUMBER=
NEXT_PUBLIC_SUPPORT_HOURS=
NEXT_PUBLIC_BUSINESS_ADDRESS=
```

These details appear in the footer, contact page and homepage FAQ. Use an international number with country code for `NEXT_PUBLIC_WHATSAPP_NUMBER`. Do not add example or placeholder contact details.

## Admin login

1. In Supabase, go to **Authentication → Users** and add an email/password user.
2. In **SQL Editor**, run `supabase/admin.sql`.
3. Allowlist that user's email:

```sql
insert into public.admin_users (email) values ('admin@example.com');
```

4. Visit `/admin` and sign in. The protected dashboard lets you add, edit and delete products and their seller price rows.

Public visitors cannot write data: `admin.sql` adds RLS insert/update/delete policies that call a security-definer `is_admin()` helper. Never expose a `service_role` key in `NEXT_PUBLIC_*` variables.

## Customer accounts

Run `supabase/customer-auth.sql` in the same Supabase project after `schema.sql`, then run `supabase/account-roles.sql`. These migrations create the customer profile and secure account-role records linked to `auth.users`, and allow authenticated customers to read or update only their own profile. The phone-first migration below adds the optional customer contact email and consent timestamp without replacing the existing role/profile tables or admin policies.

Before enabling phone-first registration, back up the Supabase project and run `supabase/phone-first-registration.sql` after `customer-auth.sql` and `account-roles.sql`. New password accounts use a normalized Nigerian phone number as their Supabase Auth identifier; an optional email is saved as contact information, not as the sign-in ID. Existing email/password accounts remain supported. The migration stores consent timestamps and makes seller contact email optional without replacing existing profile or approval data.

Customer pages:

- `/register` — create an account with name, phone and password; contact email is optional.
- `/login` — sign in with phone for new accounts or email for existing accounts.
- `/account/register` and `/account/login` — legacy aliases that redirect to the canonical auth pages while preserving query parameters.
- `/account/forgot-password` and `/account/reset-password` — request and complete password resets.
- `/account` — protected customer dashboard with account overview, profile, order history, delivery addresses, wishlist, password settings and sign out.
- `/shop` — customer-only shopping page. Start Shopping sends visitors to login/registration and returns them to the shop after authentication.
- `/checkout` — customer-only checkout; the customer profile and order history are protected by Supabase RLS.

In Supabase **Authentication → URL Configuration**, add your deployed site URL and the callback URL `https://your-site-domain/auth/callback` to the allowed redirect URLs. Also add `http://localhost:3000/auth/callback` for local testing. Password recovery email delivery must be enabled/configured in Supabase for existing email accounts. Phone confirmation depends on the phone-auth settings and SMS provider configured in Supabase.

### Customer feedback and verified price history

After setting up `admin.sql` and allowlisting an administrator, run `supabase/customer-features.sql` in the SQL Editor. It adds customer feedback and price-observation tables, RLS policies, and a seller-price trigger. New or changed seller prices are recorded as **pending** and do not appear in customer charts until an administrator verifies them. Historical prices are not backfilled, so charts remain empty until new observations are created and approved.

Moderation is intentionally not added to the existing Admin Dashboard. An allowlisted administrator can review records in the Supabase SQL Editor and change `customer_feedback.status` to `approved` or `rejected`, or `price_observations.verification_status` to `verified` or `rejected`. Only approved reviews and verified prices are readable by the public. Customer-submitted names are optional and are not identity-verified.

Price alerts require browser notification permission and at least one verified observation for the selected item. They are local to the browser and are not guaranteed while the site is closed.

The customer interface is currently English-only; Hausa localization is not implemented yet.

### Customer orders

After setting up `admin.sql`, `customer-auth.sql` and `account-roles.sql`, run `supabase/orders.sql` in the SQL Editor. It adds a product description field, private order tables, and atomic order/receipt functions. Orders require an authenticated customer profile, are explicitly associated with that customer's Auth ID, and receipt lookup is restricted to that owner. The customer application calls these functions with the existing public Supabase key; it does not expose a service-role key. Direct writes remain denied.

Only the connected Supabase catalogue is eligible for online orders. Bundled fallback/demo data cannot be ordered. The database rechecks each seller's current price and returns updated quotes for customer review if a price changed. New orders require seller confirmation of availability and delivery charges before payment.

### Paystack payments

After running `supabase/marketplace-upgrade.sql` and `supabase/orders.sql`, run `supabase/payments.sql`. Configure these Vercel environment variables:

```bash
SUPABASE_SERVICE_ROLE_KEY= # server-side only; never use a NEXT_PUBLIC_ prefix
PAYSTACK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_SITE_URL=https://your-deployed-domain
```

In the Paystack dashboard, configure the webhook URL as `https://your-deployed-domain/api/payments/webhook`. Keep a test secret key for sandbox testing; live keys are blocked unless `PAYSTACK_ALLOW_LIVE=true` is explicitly set. Payment initialization and return verification happen server-side, and the order is marked paid only after Paystack verification. The secret key and Supabase service-role key must never be exposed to the browser.

### Buy Now payment links

The instant **Buy Now** flow generates a unique, secure Paystack payment link for a single seller listing without the seller split-subaccount setup used by the multi-seller cart checkout. Run `supabase/buy-now-payment-links.sql` **after** `buy-now-direct-payment.sql`, `payment-methods.sql`, `order-workflow.sql` and `wallet.sql`. It is additive and idempotent:

- Adds `orders.checkout_mode` (`quote` | `buy_now`), a secret per-order `orders.payment_token` and `orders.paystack_authorization_url`, plus `payment_settings.buy_now_enabled` and `buy_now_delivery_fee` (a flat, admin-configured delivery fee).
- `create_buy_now_order(...)` re-reads the listing price from `sellers`/`products` inside the database (browser prices are ignored), computes subtotal + delivery + service fee, writes the order/item and a **pre-confirmed** `seller_order_confirmations` row so the existing `finalize_order_payment` → `seller_credit_payout` pipeline, commission and seller wallet work unchanged.
- The customer flow is: product **Buy Now** → `/buy-now` (quantity + delivery details) → `POST /api/orders/buy-now` (server order + reference + Paystack link) → `/pay/[payment_token]` (product image/name, quantity, seller, delivery fee, total, copyable link and **Pay Now**) → Paystack hosted checkout → `/order/[receipt_token]` confirmation.
- `POST /api/payments/direct-initialize` regenerates a link for an existing Buy Now order (owner-checked). The existing signed webhook and `/api/payments/verify` validate amount (kobo), currency (`NGN`) and reference, and remain idempotent.
- Admins get **Admin → Payment links** (`/admin/payment-links`, backed by `admin_list_payment_links`) showing the link, customer, product/seller, references, amounts, payment and delivery status, commission and seller earnings, plus the Buy Now fee/toggle. Sellers still only see their own orders via `get_seller_orders`; for `buy_now` orders the quote/delivery controls are hidden so sellers cannot alter the locked amount or payment status.

Test mode: set `PAYSTACK_SECRET_KEY=sk_test_...` in Vercel (Production) and redeploy. Paystack test account resolution only accepts its sandbox pairs (for example `0123456789` / bank code `058`); use Paystack test cards on the hosted checkout. The webhook can be exercised with the Paystack CLI or the dashboard's "Test webhook"; the return page also calls `/api/payments/verify` as a fallback.

In addition to Paystack, an administrator can configure a settlement bank account for **manual bank transfer**: after seller confirmation, the customer sees the exact amount, bank name, account name and account number, and submits a transfer reference with an optional receipt. This sets the order to `pending_verification` only — an administrator must verify the transfer against actual bank records before the order is marked paid. Run `supabase/bank-transfer.sql`, `supabase/buy-now-direct-payment.sql` and `supabase/messaging.sql` (in that order, after `supabase/orders.sql` and `supabase/payments.sql`) to enable manual transfers, Buy Now checkout details (WhatsApp/state/city), admin payment phone/WhatsApp contacts and customer–seller messaging.

Flutterwave, cash on delivery and seller wallet withdrawals are not implemented yet. A successful production build does not verify a payment-provider integration: sandbox transactions and webhook delivery require configured provider credentials and live verification.

### Customer dashboard data

After running `schema.sql`, `customer-auth.sql`, `account-roles.sql` and `orders.sql`, run `supabase/customer-dashboard.sql`. It adds customer-owned delivery addresses and wishlist records, default-address handling, and owner-scoped reads for order history. Row Level Security restricts profiles, addresses, wishlist items and customer order history to their owning customer. The migration does not modify the Admin Dashboard or its authentication.

If the dashboard reports that its data tables are unavailable, apply this migration in the Supabase SQL Editor and reload `/account`. Wishlist saves from the product catalogue sync to Supabase for signed-in customers; guest saved items continue to use browser storage.

## Publish to Vercel

1. Initialise Git and push this folder to GitHub, GitLab or Bitbucket:

```bash
git init
git add .
git commit -m "Launch Harvest Basket marketplace redesign"
git remote add origin <your-repo-url>
git push -u origin main
```

2. In Vercel, choose **Add New → Project** and import that repository. Vercel detects Next.js automatically; `vercel.json` also declares the framework and build command.
3. In **Project → Settings → Environment Variables**, add the Supabase variables, plus the optional contact and WhatsApp variables if you use them.
4. Click **Deploy**.

> `NEXT_PUBLIC_*` values are embedded at build time, so add them in Vercel **before** the build runs, then redeploy if you change them later.

Alternatively, with the Vercel CLI:

```bash
npm i -g vercel
vercel
```

## Notes

- Built with Next.js App Router, React 19 and plain CSS. The storefront design lives in `app/harvest.css`; legacy CSS is retained for the admin and product detail pages.
- `supabase/seed.sql` and bundled fallback products/prices/sellers/testimonials are **sample/demo content**. Keep only genuine, orderable listings in the connected Supabase catalogue.
- Product photos are illustrative images stored in `public/assets/products` and sourced from Wikimedia Commons.
- The homepage catalogue is server-rendered; search, filters, cart and dialogs run client-side.
