# Naija Food Prices — Next.js + Supabase + Vercel

A responsive Next.js landing page for a sample Nigerian food price comparison concept. The catalogue can be loaded from Supabase, with bundled sample data as an automatic fallback.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Connect Supabase

1. Create a Supabase project at https://supabase.com/dashboard.
2. In **SQL Editor**, run `supabase/schema.sql`.
3. Then run `supabase/seed.sql`. This loads 7 categories, 31 products, 93 seller rows and 3 sample testimonials. Re-running the seed resets those tables.
4. Copy `.env.example` to `.env.local` and fill in your project values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

5. Restart `npm run dev`. The footer will say “loaded from Supabase”.

The public tables have Row Level Security enabled with public `select` policies. Write access is only granted to allowlisted admin users (see below).

If the environment variables are missing, invalid, or the fetch fails, the site automatically uses the bundled catalogue in `data/catalog.js`, so it never renders blank.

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
git commit -m "Convert Naija Food Prices to Next.js with Supabase"
git remote add origin <your-repo-url>
git push -u origin main
```

2. In Vercel, choose **Add New → Project** and import that repository. Vercel detects Next.js automatically; `vercel.json` also declares the framework and build command.
3. In **Project → Settings → Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for Production, Preview and Development.
4. Click **Deploy**.

> `NEXT_PUBLIC_*` values are embedded at build time, so add them in Vercel **before** the build runs, then redeploy if you change them later.

Alternatively, with the Vercel CLI:

```bash
npm i -g vercel
vercel
```

## Notes

- Built with Next.js App Router, React 19 and plain CSS.
- Prices, sellers, testimonials and photos remain **sample/demo content**, even when stored in Supabase.
- Product photos are illustrative images stored in `public/assets/products` and sourced from Wikimedia Commons.
- Search, filters, location selection, comparison and information dialogs all run client-side.
