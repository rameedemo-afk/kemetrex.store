# Kemetrex.com — Bilingual Digital Store (Cloudflare Pages + Supabase)

Full-stack digital store for PDF books & digital products at **https://kemetrex.com**.

## Stack
- **Frontend**: Vanilla ES Modules + Editorial CSS (Beige, White, Black, Navy, Orange, Red) — Bilingual Arabic (RTL) & English (LTR)
- **Backend**: Cloudflare Pages Functions (`/functions/api/*`)
- **Database, Auth & Storage**: Supabase (PostgreSQL + RLS + Private `digital-products` & Public `public-media` buckets)
- **Payments**: Stripe Checkout & PayPal Orders API (**USD**)
- **Timezone**: `Australia/Sydney`
- **Primary Admin**: `its.rymio@gmail.com` (auto-promoted by database trigger on signup)

## Required Cloudflare Pages Environment Variables
| Variable | Required | Description |
| :--- | :---: | :--- |
| `SUPABASE_URL` | Yes | Supabase Project URL |
| `SUPABASE_ANON_KEY` | Yes | Supabase Public Anon Key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase Service Role Key (Server-side only) |
| `STRIPE_SECRET_KEY` | For Stripe | Stripe Secret Key (`sk_live_...` or `sk_test_...`) |
| `PAYPAL_CLIENT_ID` | For PayPal | PayPal REST App Client ID |
| `PAYPAL_CLIENT_SECRET` | For PayPal | PayPal REST App Secret |
| `PAYPAL_MODE` | Optional | `live` or `sandbox` |
| `SITE_URL` | Yes | `https://kemetrex.com` |
| `TIMEZONE` | Yes | `Australia/Sydney` |
| `CURRENCY` | Yes | `USD` |
