# Harvest Basket — Nigeria’s food marketplace

A modern Next.js storefront for discovering Nigerian foodstuffs, comparing catalogue prices and building a shopping basket. The catalogue is loaded from Supabase when configured, with bundled sample data as an automatic fallback. The existing Supabase admin dashboard and product detail pages are preserved.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Storefront features

- Sticky responsive navigation with search, category links and a cart badge.
- 12 clickable shopping categories and a filterable, searchable product catalogue.
- Product cards show catalogue prices, pack size, seller and location, with **Add to Cart**, **Save**, and **View Details** actions.
- Saved items are kept in the current browser using local storage; no customer account is required.
- The basket persists in `localStorage` and supports quantity changes, removal and a copyable order request. No payments are taken on this demo site.
- The basket includes a budget calculator that compares its subtotal with a user-entered spending limit.
- Price values are explicitly illustrative and unverified. Savings/offers are hidden until verified price data is available.
- Customer Reviews shows an honest verified-reviews-only state because the seeded testimonials are sample content.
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

5. Restart `npm run dev`. The footer will say “Catalogue loaded from Supabase”.

The public tables have Row Level Security enabled with public `select` policies. Write access is only granted to allowlisted admin users (see below).

If the environment variables are missing, invalid, or the fetch fails, the site automatically uses the bundled catalogue in `data/catalog.js`, so it never renders blank.

### Optional storefront variables

```bash
NEXT_PUBLIC_CONTACT_EMAIL=hello@harvestbasket.example
NEXT_PUBLIC_WHATSAPP_NUMBER=2348012345678
```

`NEXT_PUBLIC_CONTACT_EMAIL` changes the footer contact address. `NEXT_PUBLIC_WHATSAPP_NUMBER` enables the **Send on WhatsApp** button in the cart review; use digits only, starting with the country code.

## Admin login

1. In Supabase, go to **Authentication → Users** and add an email/password user.
2. In **SQL Editor**, run `supabase/admin.sql`.
3. Allowlist that user's email:

```sql
insert into public.admin_users (email) values ('admin@example.com');
```

4. Visit `/admin` and sign in. The protected dashboard lets you add, edit and delete products and their seller price rows.

Public visitors cannot write data: `admin.sql` adds RLS insert/update/delete policies that call a security-definer `is_admin()` helper. Never expose a `service_role` key in `NEXT_PUBLIC_*` variables.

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
- Prices, sellers, testimonials and photos remain **sample/demo content**, even when stored in Supabase.
- Product photos are illustrative images stored in `public/assets/products` and sourced from Wikimedia Commons.
- The homepage catalogue is server-rendered; search, filters, cart and dialogs run client-side.
